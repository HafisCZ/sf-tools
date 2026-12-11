pub mod game;
pub mod settings;

#[cfg(windows)]
mod dial;
#[cfg(windows)]
mod hook;
#[cfg(windows)]
mod paint;
#[cfg(windows)]
mod penguin;
#[cfg(windows)]
mod server;
#[cfg(windows)]
mod tools;

#[cfg(windows)]
const DLL_PROCESS_ATTACH: u32 = 1;

#[cfg(windows)]
#[no_mangle]
pub unsafe extern "system" fn DllMain(_module: usize, reason: u32, _reserved: usize) -> i32 {
    if reason == DLL_PROCESS_ATTACH {
        // Everything waits on its own thread, nothing may block the loader here
        std::thread::spawn(start);
    }

    1
}

#[cfg(windows)]
fn start() {
    // Gives up when the game code never loads
    if !hook::install() {
        return;
    }

    std::thread::spawn(server::run);

    penguin::run();
}
