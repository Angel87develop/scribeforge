//! The copy that comes from the Microsoft Store.
//!
//! The Store brings the new versions of what it installs, so that copy never
//! looks for them by itself nor runs an installer. It is the same program as
//! the others: what tells it apart is that Windows started it from a package.

/// Whether Windows started this program from a package.
#[cfg(windows)]
pub fn is_packaged() -> bool {
    #[link(name = "kernel32")]
    extern "system" {
        fn GetCurrentPackageFullName(length: *mut u32, name: *mut u16) -> i32;
    }
    const APPMODEL_ERROR_NO_PACKAGE: i32 = 15700;
    let mut length = 0;
    // With no room for the name, it only says how long it is.
    unsafe { GetCurrentPackageFullName(&mut length, std::ptr::null_mut()) != APPMODEL_ERROR_NO_PACKAGE }
}

#[cfg(not(windows))]
pub fn is_packaged() -> bool {
    false
}
