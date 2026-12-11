use std::cell::{Cell, RefCell};
use std::ffi::c_void;
use std::ptr::{null, null_mut};

use steam_shared::wide;
use windows_sys::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    CreateFontW, CreatePen, CreateSolidBrush, DeleteObject, DrawFocusRect, DrawTextW, FillRect,
    GetDC, InvalidateRect, ReleaseDC, RoundRect, SelectObject, SetBkMode, SetTextColor,
    CLEARTYPE_QUALITY, DEFAULT_CHARSET, DT_CALCRECT, DT_CENTER, DT_NOPREFIX, DT_SINGLELINE,
    DT_VCENTER, DT_WORDBREAK, FW_NORMAL, FW_SEMIBOLD, HBRUSH, HDC, HFONT, PS_SOLID, TRANSPARENT,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::SystemServices::{SS_NOPREFIX, SS_OWNERDRAW};
use windows_sys::Win32::UI::Controls::{
    LoadIconWithScaleDown, DRAWITEMSTRUCT, ODS_FOCUS, ODS_NOFOCUSRECT, ODS_SELECTED,
};
use windows_sys::Win32::UI::HiDpi::{AdjustWindowRectExForDpi, GetDpiForSystem};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::SetFocus;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyIcon, DestroyWindow, DispatchMessageW, DrawIconEx,
    GetMessageW, GetSystemMetrics, GetWindowTextW, IsDialogMessageW, IsWindowVisible, KillTimer,
    LoadCursorW, MoveWindow, RegisterClassExW, SendMessageW, SetForegroundWindow, SetTimer,
    SetWindowPos, SetWindowTextW, ShowWindow, SystemParametersInfoW, TranslateMessage, BN_CLICKED,
    BS_OWNERDRAW, BS_PUSHBUTTON, DI_NORMAL, HICON, HMENU, IDCANCEL, IDC_ARROW, IDOK, MSG,
    SM_CXICON, SM_CXSMICON, SPI_GETWORKAREA, SWP_NOACTIVATE, SWP_NOZORDER, SW_SHOW, WM_CLOSE,
    WM_COMMAND, WM_CTLCOLORBTN, WM_CTLCOLORSTATIC, WM_DPICHANGED, WM_DRAWITEM, WM_SETFONT,
    WM_TIMER, WNDCLASSEXW, WS_CAPTION, WS_CHILD, WS_EX_CONTROLPARENT, WS_MINIMIZEBOX,
    WS_OVERLAPPED, WS_SYSMENU, WS_TABSTOP, WS_VISIBLE,
};

use super::NAME;

pub struct Button {
    pub id: i32,
    pub label: &'static str,
}

pub const CLOSE: Button = Button {
    id: 103,
    label: "Close",
};

// The first button is the blue one, Cancel is added last when has_cancel is set
#[derive(Default)]
pub struct Dialog<'a> {
    pub heading: &'a str,
    pub info: &'a str,
    pub text: &'a str,
    pub buttons: &'a [Button],
    pub has_cancel: bool,
}

const fn rgb(red: u8, green: u8, blue: u8) -> COLORREF {
    red as u32 | (green as u32) << 8 | (blue as u32) << 16
}

const BACKGROUND: COLORREF = rgb(243, 243, 243);
const ACCENT: COLORREF = rgb(0, 95, 184);
const ACCENT_PRESSED: COLORREF = rgb(0, 76, 148);
const TEXT_STRONG: COLORREF = rgb(26, 26, 26);
const TEXT_BODY: COLORREF = rgb(59, 59, 59);
const TEXT_MUTED: COLORREF = rgb(95, 95, 95);

const WIDTH: i32 = 560;
const HEIGHT: i32 = 328;

const ICON_ID: i32 = 10;
const HEADING_ID: i32 = 11;
const PUBLISHER_ID: i32 = 12;
const INFO_ID: i32 = 13;
const TEXT_ID: i32 = 14;

const TICK: usize = 1;

#[derive(Clone, Copy)]
struct Controls {
    window: HWND,
    icon: HWND,
    heading: HWND,
    publisher: HWND,
    info: HWND,
    text: HWND,
    background: HBRUSH,
}

#[derive(Clone, Copy)]
struct Fonts {
    heading: HFONT,
    body: HFONT,
    small: HFONT,
    big_icon: HICON,
}

// Cells, because the window procedure runs in the middle of the calls that change these
#[derive(Default)]
struct State {
    controls: Cell<Option<Controls>>,
    fonts: Cell<Option<Fonts>>,
    buttons: RefCell<Vec<HWND>>,
    dpi: Cell<i32>,
    primary: Cell<i32>,
    answer: Cell<Option<i32>>,
}

thread_local! {
    static STATE: State = State::default();
}

fn scale(value: i32) -> i32 {
    STATE.with(|state| value * state.dpi.get() / 96)
}

fn get_controls() -> Controls {
    STATE.with(|state| state.controls.get()).unwrap()
}

fn get_fonts() -> Fonts {
    STATE.with(|state| state.fonts.get()).unwrap()
}

fn get_buttons() -> Vec<HWND> {
    STATE.with(|state| state.buttons.borrow().clone())
}

unsafe fn load_icon(size: i32) -> HICON {
    let mut icon = null_mut();

    // Icon 2 is the plain penguin. Icon 1 is the blue tile Windows shows for the exe
    LoadIconWithScaleDown(
        GetModuleHandleW(null()),
        std::ptr::without_provenance(2),
        size,
        size,
        &mut icon,
    );

    icon
}

unsafe fn create_font(size: i32, weight: u32) -> HFONT {
    CreateFontW(
        -scale(size),
        0,
        0,
        0,
        weight as i32,
        0,
        0,
        0,
        DEFAULT_CHARSET as u32,
        0,
        0,
        CLEARTYPE_QUALITY as u32,
        0,
        wide("Segoe UI").as_ptr(),
    )
}

unsafe fn delete_fonts_and_icon() {
    let Some(fonts) = STATE.with(|state| state.fonts.take()) else {
        return;
    };

    for font in [fonts.heading, fonts.body, fonts.small] {
        DeleteObject(font);
    }

    DestroyIcon(fonts.big_icon);
}

unsafe fn create_fonts_and_icon() {
    delete_fonts_and_icon();

    let fonts = Fonts {
        heading: create_font(24, FW_SEMIBOLD),
        body: create_font(14, FW_NORMAL),
        small: create_font(13, FW_NORMAL),
        big_icon: load_icon(scale(80)),
    };

    STATE.with(|state| state.fonts.set(Some(fonts)));

    let controls = get_controls();
    let assigned = [
        (controls.heading, fonts.heading),
        (controls.publisher, fonts.small),
        (controls.info, fonts.small),
        (controls.text, fonts.body),
    ];

    for entry in assigned {
        SendMessageW(entry.0, WM_SETFONT, entry.1 as usize, 1);
    }

    for button in get_buttons() {
        SendMessageW(button, WM_SETFONT, fonts.body as usize, 1);
    }
}

unsafe fn create_child(window: HWND, class: &str, style: u32, id: i32) -> HWND {
    CreateWindowExW(
        0,
        wide(class).as_ptr(),
        null(),
        WS_CHILD | WS_VISIBLE | style,
        0,
        0,
        0,
        0,
        window,
        id as isize as HMENU,
        GetModuleHandleW(null()),
        null(),
    )
}

unsafe fn create_window() {
    let instance = GetModuleHandleW(null());
    let class_name = wide("SFToolsWindow");
    let dpi = GetDpiForSystem() as i32;
    let background = CreateSolidBrush(BACKGROUND);

    STATE.with(|state| state.dpi.set(dpi));

    let mut class: WNDCLASSEXW = std::mem::zeroed();

    class.cbSize = std::mem::size_of::<WNDCLASSEXW>() as u32;
    class.lpfnWndProc = Some(handle_message);
    class.hInstance = instance;
    class.hCursor = LoadCursorW(null_mut(), IDC_ARROW);
    class.hbrBackground = background;
    class.hIcon = load_icon(GetSystemMetrics(SM_CXICON));
    class.hIconSm = load_icon(GetSystemMetrics(SM_CXSMICON));
    class.lpszClassName = class_name.as_ptr();

    RegisterClassExW(&class);

    let style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
    let mut frame = RECT {
        left: 0,
        top: 0,
        right: scale(WIDTH),
        bottom: scale(HEIGHT),
    };

    AdjustWindowRectExForDpi(&mut frame, style, 0, WS_EX_CONTROLPARENT, dpi as u32);

    let mut area: RECT = std::mem::zeroed();

    SystemParametersInfoW(SPI_GETWORKAREA, 0, &mut area as *mut RECT as *mut c_void, 0);

    let width = frame.right - frame.left;
    let height = frame.bottom - frame.top;

    let window = CreateWindowExW(
        WS_EX_CONTROLPARENT,
        class_name.as_ptr(),
        wide(NAME).as_ptr(),
        style,
        area.left + (area.right - area.left - width) / 2,
        area.top + (area.bottom - area.top - height) / 2,
        width,
        height,
        null_mut(),
        null_mut(),
        instance,
        null(),
    );

    let controls = Controls {
        window,
        icon: create_child(window, "STATIC", SS_OWNERDRAW, ICON_ID),
        heading: create_child(window, "STATIC", SS_NOPREFIX, HEADING_ID),
        publisher: create_child(window, "STATIC", SS_NOPREFIX, PUBLISHER_ID),
        info: create_child(window, "STATIC", SS_NOPREFIX, INFO_ID),
        text: create_child(window, "STATIC", SS_NOPREFIX, TEXT_ID),
        background,
    };

    SetWindowTextW(controls.publisher, wide("Publisher: SFTools").as_ptr());

    STATE.with(|state| state.controls.set(Some(controls)));

    create_fonts_and_icon();
}

unsafe fn read_text(control: HWND) -> Vec<u16> {
    let mut text = [0u16; 512];
    let length = GetWindowTextW(control, text.as_mut_ptr(), text.len() as i32);

    text[..length.max(0) as usize].to_vec()
}

unsafe fn measure(text: &[u16], font: HFONT, width: i32, format: u32) -> RECT {
    let window = get_controls().window;
    let context = GetDC(window);
    let previous = SelectObject(context, font);

    let mut rect = RECT {
        left: 0,
        top: 0,
        right: width,
        bottom: 0,
    };

    DrawTextW(
        context,
        text.as_ptr(),
        text.len() as i32,
        &mut rect,
        format | DT_CALCRECT | DT_NOPREFIX,
    );

    SelectObject(context, previous);
    ReleaseDC(window, context);

    rect
}

unsafe fn place(control: HWND, left: i32, top: i32, width: i32, height: i32) {
    MoveWindow(
        control,
        scale(left),
        scale(top),
        scale(width),
        scale(height),
        1,
    );
}

unsafe fn layout() {
    let controls = get_controls();
    let fonts = get_fonts();

    place(controls.icon, 32, 16, 80, 80);
    place(controls.heading, 132, 19, 396, 32);
    place(controls.publisher, 132, 55, 396, 18);
    place(controls.info, 132, 75, 396, 18);

    let width = scale(496);
    let text = read_text(controls.text);
    let text_height = measure(&text, fonts.body, width, DT_WORDBREAK).bottom;

    MoveWindow(controls.text, scale(32), scale(112), width, text_height, 1);

    let buttons = get_buttons();
    let widths: Vec<i32> = buttons
        .iter()
        .map(|button| {
            let label = measure(&read_text(*button), fonts.body, 0, DT_SINGLELINE);

            (label.right + scale(28)).max(scale(112))
        })
        .collect();

    let total: i32 = widths.iter().sum::<i32>() + scale(8) * (widths.len() as i32 - 1).max(0);
    let mut left = scale(WIDTH - 24) - total;

    for index in 0..buttons.len() {
        MoveWindow(
            buttons[index],
            left,
            scale(HEIGHT - 52),
            widths[index],
            scale(32),
            1,
        );

        left += widths[index] + scale(8);
    }
}

unsafe fn create_button(window: HWND, style: i32, id: i32, label: &str, font: HFONT) -> HWND {
    let button = create_child(window, "BUTTON", style as u32 | WS_TABSTOP, id);

    SetWindowTextW(button, wide(label).as_ptr());
    SendMessageW(button, WM_SETFONT, font as usize, 1);

    button
}

unsafe fn present(dialog: &Dialog) {
    if STATE.with(|state| state.controls.get()).is_none() {
        create_window();
    }

    let controls = get_controls();
    let fonts = get_fonts();

    SetWindowTextW(controls.heading, wide(dialog.heading).as_ptr());
    SetWindowTextW(controls.info, wide(dialog.info).as_ptr());
    SetWindowTextW(controls.text, wide(dialog.text).as_ptr());

    for button in STATE.with(|state| state.buttons.take()) {
        DestroyWindow(button);
    }

    let mut buttons = Vec::new();

    for index in 0..dialog.buttons.len() {
        let style = if index == 0 {
            BS_OWNERDRAW
        } else {
            BS_PUSHBUTTON
        };

        buttons.push(create_button(
            controls.window,
            style,
            dialog.buttons[index].id,
            dialog.buttons[index].label,
            fonts.body,
        ));
    }

    if dialog.has_cancel {
        buttons.push(create_button(
            controls.window,
            BS_PUSHBUTTON,
            IDCANCEL,
            "Cancel",
            fonts.body,
        ));
    }

    let primary = dialog.buttons.first().map_or(0, |button| button.id);
    let focused = buttons.first().copied();

    STATE.with(|state| {
        state.primary.set(primary);
        state.buttons.replace(buttons);
    });

    layout();

    InvalidateRect(controls.window, null(), 1);

    if IsWindowVisible(controls.window) == 0 {
        ShowWindow(controls.window, SW_SHOW);
        SetForegroundWindow(controls.window);
    }

    if let Some(button) = focused {
        SetFocus(button);
    }
}

unsafe fn draw_button(item: &DRAWITEMSTRUCT, background: HBRUSH, font: HFONT) {
    let color = if item.itemState & ODS_SELECTED != 0 {
        ACCENT_PRESSED
    } else {
        ACCENT
    };

    let rect = item.rcItem;

    FillRect(item.hDC, &rect, background);

    let brush = CreateSolidBrush(color);
    let pen = CreatePen(PS_SOLID, 1, color);
    let previous_brush = SelectObject(item.hDC, brush);
    let previous_pen = SelectObject(item.hDC, pen);

    RoundRect(
        item.hDC,
        rect.left,
        rect.top,
        rect.right,
        rect.bottom,
        scale(8),
        scale(8),
    );

    SelectObject(item.hDC, previous_brush);
    SelectObject(item.hDC, previous_pen);
    DeleteObject(brush);
    DeleteObject(pen);

    let label = read_text(item.hwndItem);
    let previous_font = SelectObject(item.hDC, font);
    let mut text_rect = rect;

    SetBkMode(item.hDC, TRANSPARENT as i32);
    SetTextColor(item.hDC, rgb(255, 255, 255));
    DrawTextW(
        item.hDC,
        label.as_ptr(),
        label.len() as i32,
        &mut text_rect,
        DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX,
    );
    SelectObject(item.hDC, previous_font);

    if item.itemState & ODS_FOCUS != 0 && item.itemState & ODS_NOFOCUSRECT == 0 {
        let inset = scale(3);
        let focus = RECT {
            left: rect.left + inset,
            top: rect.top + inset,
            right: rect.right - inset,
            bottom: rect.bottom - inset,
        };

        DrawFocusRect(item.hDC, &focus);
    }
}

unsafe fn draw_item(item: &DRAWITEMSTRUCT, controls: Controls, fonts: Fonts) {
    if item.CtlID as i32 != ICON_ID {
        draw_button(item, controls.background, fonts.body);

        return;
    }

    let rect = item.rcItem;

    FillRect(item.hDC, &rect, controls.background);
    DrawIconEx(
        item.hDC,
        rect.left,
        rect.top,
        fonts.big_icon,
        rect.right - rect.left,
        rect.bottom - rect.top,
        0,
        null_mut(),
        DI_NORMAL,
    );
}

unsafe extern "system" fn handle_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let controls = STATE.with(|state| state.controls.get());
    let fonts = STATE.with(|state| state.fonts.get());

    match message {
        WM_COMMAND => {
            let id = (wparam & 0xFFFF) as i32;
            let code = ((wparam >> 16) & 0xFFFF) as u32;

            if code == BN_CLICKED {
                STATE.with(|state| {
                    // Enter arrives as IDOK and stands for the blue button
                    let answer = if id == IDOK { state.primary.get() } else { id };

                    if answer != 0 {
                        state.answer.set(Some(answer));
                    }
                });
            }

            return 0;
        }
        WM_CLOSE => {
            STATE.with(|state| state.answer.set(Some(IDCANCEL)));

            return 0;
        }
        WM_CTLCOLORSTATIC | WM_CTLCOLORBTN => {
            if let Some(controls) = controls {
                let control = lparam as HWND;
                let color = if control == controls.heading {
                    TEXT_STRONG
                } else if control == controls.text {
                    TEXT_BODY
                } else {
                    TEXT_MUTED
                };

                SetTextColor(wparam as HDC, color);
                SetBkMode(wparam as HDC, TRANSPARENT as i32);

                return controls.background as LRESULT;
            }
        }
        WM_DRAWITEM => {
            if let (Some(controls), Some(fonts)) = (controls, fonts) {
                draw_item(&*(lparam as *const DRAWITEMSTRUCT), controls, fonts);

                return 1;
            }
        }
        WM_DPICHANGED => {
            if controls.is_some() {
                let suggested = &*(lparam as *const RECT);

                STATE.with(|state| state.dpi.set(((wparam >> 16) & 0xFFFF) as i32));

                create_fonts_and_icon();
                SetWindowPos(
                    window,
                    null_mut(),
                    suggested.left,
                    suggested.top,
                    suggested.right - suggested.left,
                    suggested.bottom - suggested.top,
                    SWP_NOZORDER | SWP_NOACTIVATE,
                );
                layout();

                return 0;
            }
        }
        _ => {}
    }

    DefWindowProcW(window, message, wparam, lparam)
}

unsafe fn run_loop(on_tick: &dyn Fn() -> bool) -> Option<i32> {
    let window = get_controls().window;

    STATE.with(|state| state.answer.set(None));

    SetTimer(window, TICK, 100, None);

    let result = loop {
        let mut message: MSG = std::mem::zeroed();

        if GetMessageW(&mut message, null_mut(), 0, 0) <= 0 {
            break Some(IDCANCEL);
        }

        if message.message == WM_TIMER && message.hwnd == window && message.wParam == TICK {
            if on_tick() {
                break None;
            }

            continue;
        }

        if IsDialogMessageW(window, &message) == 0 {
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }

        if let Some(answer) = STATE.with(|state| state.answer.take()) {
            break Some(answer);
        }
    };

    KillTimer(window, TICK);

    result
}

pub fn ask(dialog: &Dialog) -> i32 {
    unsafe {
        present(dialog);

        run_loop(&|| false).unwrap_or(IDCANCEL)
    }
}

pub fn wait_until(dialog: &Dialog, is_done: &dyn Fn() -> bool) -> bool {
    unsafe {
        present(dialog);

        run_loop(is_done).is_none()
    }
}

pub fn close() {
    unsafe {
        let Some(controls) = STATE.with(|state| state.controls.take()) else {
            return;
        };

        DestroyWindow(controls.window);
        delete_fonts_and_icon();

        STATE.with(|state| state.buttons.replace(Vec::new()));
    }
}
