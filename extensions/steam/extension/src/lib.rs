pub mod game;
pub mod settings;
pub mod state;
pub mod tally;

#[cfg(windows)]
mod browser;
#[cfg(windows)]
mod health;
#[cfg(windows)]
mod hook;
#[cfg(windows)]
mod overlay;
#[cfg(windows)]
mod paint;
#[cfg(windows)]
mod panel;
#[cfg(windows)]
mod penguin;
#[cfg(windows)]
mod server;
#[cfg(windows)]
mod unity;

#[cfg(windows)]
const DLL_PROCESS_ATTACH: u32 = 1;

#[cfg(windows)]
#[no_mangle]
pub unsafe extern "system" fn DllMain(_module: usize, reason: u32, _reserved: usize) -> i32 {
    if reason == DLL_PROCESS_ATTACH {
        std::thread::spawn(start);
    }

    1
}

#[cfg(windows)]
fn start() {
    if !hook::install() {
        return;
    }

    std::thread::spawn(server::run);

    penguin::run();
}
