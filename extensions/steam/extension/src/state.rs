use std::sync::{Condvar, Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::game::Game;
use crate::tally::Tally;

#[derive(Clone)]
pub struct State {
    pub version: u64,
    pub game: Option<Game>,
    pub game_version: u64,
    pub tally: Option<Tally>,
    pub tally_version: u64,
}

static STATE: Mutex<State> = Mutex::new(State {
    version: 1,
    game: None,
    game_version: 1,
    tally: None,
    tally_version: 1,
});

static CHANGED: Condvar = Condvar::new();

fn change() -> MutexGuard<'static, State> {
    let mut state = STATE.lock().unwrap();

    state.version += 1;

    CHANGED.notify_all();

    state
}

fn get_time() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

pub fn store_response(url: &str, text: &str) {
    let mut state = change();
    let mut game = state.game.clone().unwrap_or_default();

    let Some(changed_items) = game.store(url, text) else {
        return;
    };

    let is_recorded = state
        .tally
        .as_mut()
        .is_some_and(|tally| tally.add(&game, &changed_items, get_time()));

    state.game = Some(game);
    state.game_version = state.version;

    if is_recorded {
        state.tally_version = state.version;
    }
}

pub fn start_tally() {
    let mut state = change();

    state.tally = Some(Tally::start(state.game.as_ref(), get_time()));
    state.tally_version = state.version;
}

pub fn end_tally() {
    let mut state = change();

    state.tally = None;
    state.tally_version = state.version;
}

pub fn has_tally() -> bool {
    STATE.lock().unwrap().tally.is_some()
}

pub fn clear() {
    let mut state = change();

    state.game = None;
    state.game_version = state.version;
    state.tally = None;
    state.tally_version = state.version;
}

pub fn refresh() {
    drop(change());
}

pub fn wait_for_change(seen: u64) -> State {
    let state = STATE.lock().unwrap();
    let (state, _) = CHANGED
        .wait_timeout_while(state, Duration::from_secs(15), |state| {
            state.version == seen
        })
        .unwrap();

    state.clone()
}
