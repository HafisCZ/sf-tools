use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Condvar, Mutex};
use std::time::Duration;

use crate::hook;
use crate::settings::{self, log};
use crate::tally::Tally;

pub const ADDRESS: &str = "127.0.0.1:47810";

struct State {
    version: u64,
    game: Option<String>,
    tally: Option<Tally>,
}

static STATE: Mutex<State> = Mutex::new(State {
    version: 0,
    game: None,
    tally: None,
});

static CHANGED: Condvar = Condvar::new();

static CLIENTS: AtomicUsize = AtomicUsize::new(0);

pub fn has_clients() -> bool {
    CLIENTS.load(Ordering::SeqCst) > 0
}

pub fn publish(game: Option<String>, tally: Option<Tally>) {
    let mut state = STATE.lock().unwrap();

    state.version += 1;
    state.game = game;
    state.tally = tally;

    CHANGED.notify_all();
}

pub fn publish_tally(tally: Option<Tally>) {
    let mut state = STATE.lock().unwrap();

    state.version += 1;
    state.tally = tally;

    CHANGED.notify_all();
}

pub fn refresh() {
    STATE.lock().unwrap().version += 1;

    CHANGED.notify_all();
}

pub fn run() {
    let listener = match TcpListener::bind(ADDRESS) {
        Ok(listener) => listener,
        Err(error) => {
            log(&format!("Could not open {ADDRESS}: {error}"));
            return;
        }
    };

    for stream in listener.incoming().flatten() {
        std::thread::spawn(move || {
            let _ = serve(stream);
        });
    }
}

fn read_request(stream: &mut TcpStream) -> std::io::Result<String> {
    let mut request = Vec::new();
    let mut buffer = [0u8; 1024];

    stream.set_read_timeout(Some(Duration::from_secs(5)))?;

    while !request.windows(4).any(|window| window == b"\r\n\r\n") && request.len() < 16384 {
        let length = stream.read(&mut buffer)?;

        if length == 0 {
            break;
        }

        request.extend_from_slice(&buffer[..length]);
    }

    Ok(String::from_utf8_lossy(&request).into_owned())
}

fn serve(mut stream: TcpStream) -> std::io::Result<()> {
    let request = read_request(&mut stream)?;

    let origin = request
        .lines()
        .filter_map(|line| line.split_once(':'))
        .find(|header| header.0.eq_ignore_ascii_case("origin"))
        .map(|header| header.1.trim().to_string())
        .unwrap_or_default();

    let is_stream = request.starts_with("GET / ");
    let is_start = request.starts_with("POST /tally/start ");
    let is_end = request.starts_with("POST /tally/end ");

    // Only the selected site may read the game data
    if !(is_stream || is_start || is_end) || settings::get_origin(&settings::read()) != origin {
        return stream.write_all(
            b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        );
    }

    if !is_stream {
        if is_start && settings::read().enabled {
            hook::start_tally();
        } else if is_end {
            hook::end_tally();
        }

        return stream.write_all(format!("HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: {origin}\r\nConnection: close\r\n\r\n").as_bytes());
    }

    stream.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: {origin}\r\nConnection: close\r\n\r\n").as_bytes())?;

    CLIENTS.fetch_add(1, Ordering::SeqCst);

    let result = stream_game(&mut stream, &origin);

    CLIENTS.fetch_sub(1, Ordering::SeqCst);

    result
}

fn stream_game(stream: &mut TcpStream, origin: &str) -> std::io::Result<()> {
    let mut seen = u64::MAX;

    loop {
        let (version, game, tally) = {
            let state = STATE.lock().unwrap();
            let (state, _) = CHANGED
                .wait_timeout_while(state, Duration::from_secs(15), |state| {
                    state.version == seen
                })
                .unwrap();

            (state.version, state.game.clone(), state.tally.clone())
        };

        if settings::get_origin(&settings::read()) != origin {
            return Ok(());
        }

        if version == seen {
            stream.write_all(b": waiting\n\n")?;
            continue;
        }

        if let Some(game) = game {
            stream.write_all(format!("data: {game}\n\n").as_bytes())?;
        }

        let recording = tally.map_or("null".to_string(), |tally| tally.to_json());

        stream.write_all(
            format!("event: tally\ndata: {{\"recording\":{recording}}}\n\n").as_bytes(),
        )?;

        seen = version;
    }
}
