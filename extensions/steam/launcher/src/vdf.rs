// Steam's key value text files, like libraryfolders.vdf and the app manifests

enum Value {
    Text(String),
    Group(Vec<Entry>),
}

struct Entry {
    key: String,
    value: Value,
}

struct Reader<'a> {
    characters: std::iter::Peekable<std::str::Chars<'a>>,
}

impl Reader<'_> {
    fn skip_space(&mut self) {
        while let Some(&character) = self.characters.peek() {
            if character.is_whitespace() {
                self.characters.next();
            } else if character == '/' {
                // Comments run to the end of the line
                while self.characters.next().is_some_and(|next| next != '\n') {}
            } else {
                break;
            }
        }
    }

    fn read_text(&mut self) -> Option<String> {
        if self.characters.next()? != '"' {
            return None;
        }

        let mut text = String::new();

        loop {
            match self.characters.next()? {
                '"' => return Some(text),
                '\\' => match self.characters.next()? {
                    'n' => text.push('\n'),
                    't' => text.push('\t'),
                    other => text.push(other),
                },
                other => text.push(other),
            }
        }
    }

    fn read_entries(&mut self, is_nested: bool) -> Option<Vec<Entry>> {
        let mut entries = Vec::new();

        loop {
            self.skip_space();

            match self.characters.peek() {
                None if !is_nested => return Some(entries),
                Some('}') if is_nested => {
                    self.characters.next();

                    return Some(entries);
                }
                Some('"') => {}
                _ => return None,
            }

            let key = self.read_text()?;

            self.skip_space();

            let value = if self.characters.peek() == Some(&'{') {
                self.characters.next();

                Value::Group(self.read_entries(true)?)
            } else {
                Value::Text(self.read_text()?)
            };

            entries.push(Entry { key, value });
        }
    }
}

fn parse(text: &str) -> Option<Vec<Entry>> {
    let mut reader = Reader {
        characters: text.chars().peekable(),
    };

    reader.read_entries(false)
}

fn find<'a>(entries: &'a [Entry], key: &str) -> Option<&'a Value> {
    entries
        .iter()
        .find(|entry| entry.key.eq_ignore_ascii_case(key))
        .map(|entry| &entry.value)
}

fn as_group(value: Option<&Value>) -> Option<&[Entry]> {
    match value? {
        Value::Group(entries) => Some(entries),
        Value::Text(_) => None,
    }
}

fn as_text(value: Option<&Value>) -> Option<&str> {
    match value? {
        Value::Text(text) => Some(text),
        Value::Group(_) => None,
    }
}

// Folders of the Steam libraries that hold the app, from libraryfolders.vdf
pub fn find_libraries_with_app(text: &str, app_id: &str) -> Vec<String> {
    let Some(entries) = parse(text) else {
        return Vec::new();
    };

    let Some(libraries) = as_group(find(&entries, "libraryfolders")) else {
        return Vec::new();
    };

    libraries
        .iter()
        .filter_map(|library| {
            let Value::Group(fields) = &library.value else {
                return None;
            };

            let apps = as_group(find(fields, "apps"))?;
            apps.iter().find(|app| app.key == app_id)?;

            as_text(find(fields, "path")).map(str::to_string)
        })
        .collect()
}

// Folder name under steamapps\common, from an appmanifest file
pub fn read_install_dir(text: &str) -> Option<String> {
    let entries = parse(text)?;
    let state = as_group(find(&entries, "AppState"))?;

    as_text(find(state, "installdir")).map(str::to_string)
}
