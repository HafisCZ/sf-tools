use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

use crate::settings::{self, log};
use crate::state;

pub const ADDRESS: &str = "127.0.0.1:47810";

static CLIENTS: AtomicUsize = AtomicUsize::new(0);

pub fn has_clients() -> bool {
    CLIENTS.load(Ordering::SeqCst) > 0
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
            state::start_tally();
        } else if is_end {
            state::end_tally();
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
    let mut seen = 0;

    loop {
        let state = state::wait_for_change(seen);

        if settings::get_origin(&settings::read()) != origin {
            return Ok(());
        }

        if state.version == seen {
            stream.write_all(b": waiting\n\n")?;
            continue;
        }

        if state.game_version > seen {
            if let Some(game) = &state.game {
                stream.write_all(format!("data: {}\n\n", game.to_json()).as_bytes())?;
            }
        }

        if state.tally_version > seen {
            let recording = state
                .tally
                .as_ref()
                .map_or("null".to_string(), |tally| tally.to_json());

            stream.write_all(
                format!("event: tally\ndata: {{\"recording\":{recording}}}\n\n").as_bytes(),
            )?;
        }

        seen = state.version;
    }
}
