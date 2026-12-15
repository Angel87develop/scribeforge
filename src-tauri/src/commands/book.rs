//! The printed book: its design and its pages.

use serde::Serialize;
use tauri::State;

use crate::book::Book;
use crate::compile::{self, BookPages, CompileFormat, CompileSettings};
use crate::errors::AppResult;
use crate::fonts;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct BookDto {
    /// The design its pages have now.
    pub settings: CompileSettings,
    /// It has one of its own, instead of following the writing format.
    pub own: bool,
    pub title: String,
    pub author: String,
}

/// The design of the book of the project, with what the preferences say.
pub(super) fn design(state: &AppState, book: &Book) -> CompileSettings {
    let s = state.settings.read();
    book.settings(&s.format.active(), &s.general.language)
}

#[tauri::command]
pub fn get_book(state: State<'_, AppState>) -> AppResult<BookDto> {
    let book = state.with_project(|p| Ok(p.book.clone()))?;
    Ok(BookDto { settings: design(&state, &book), own: book.settings.is_some(), title: book.title, author: book.author })
}

/// Store the design of the book, or none to follow the writing format again.
#[tauri::command]
pub fn save_book(state: State<'_, AppState>, settings: Option<CompileSettings>, title: String, author: String) -> AppResult<()> {
    let tidy = |text: String| text.trim().chars().take(300).collect::<String>();
    state.mutate_project(|p| {
        p.book.settings = settings.map(CompileSettings::sanitized);
        (p.book.title, p.book.author) = (tidy(title), tidy(author));
        p.touch();
        Ok(())
    })
}

/// The pages of the book as they would be printed now. Away from the main
/// thread: a long one takes a moment.
#[tauri::command(async)]
pub fn lay_out_book(state: State<'_, AppState>) -> AppResult<BookPages> {
    let book = state.with_project(|p| Ok(p.book.clone()))?;
    let request = book.request(CompileFormat::Pdf, design(&state, &book));
    state.with_project(|p| Ok(compile::book_pages(p, &request)))
}

/// The fonts of this computer that a PDF can carry.
#[tauri::command(async)]
pub fn list_fonts() -> Vec<String> {
    fonts::names()
}
