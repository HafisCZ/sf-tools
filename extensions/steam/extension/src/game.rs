// Keep in step with KEPT_KEYS in extensions/browser/src/games.ts
const KEPT_KEYS: [&str; 52] = [
    "serverversion",
    "ownplayername",
    "ownplayersavecharacter",
    "ownplayersave",
    "ownplayersavepotions",
    "ownplayersaveequipment",
    "characterstatus",
    "fortress",
    "fortressstorage",
    "fortresschest",
    "owngroupname",
    "owngroupsave",
    "owngrouprank",
    "owngroupmember",
    "owngroupknights",
    "owngroupdescription",
    "charactergroup",
    "unitlevel",
    "achievement",
    "ownpets",
    "owntower",
    "dummies",
    "dummieequipment",
    "companionequipment",
    "backpack",
    "storeitemsshakes",
    "storeitemsfidget",
    "scrapbook",
    "legendaries",
    "witchshop",
    "witch",
    "idle",
    "calenderinfo",
    "itemlevelshop",
    "resources",
    "dailytasklist",
    "dailytaskrewardpreview",
    "eventtasklist",
    "eventtaskrewardpreview",
    "owndescription",
    "arcanetoilet",
    "deedsandtitlesplayersave",
    "adventure",
    "wheel",
    "dice",
    "dungeonprogresslight",
    "dungeonprogressshadow",
    "dungeonprogressclass",
    "portalprogress",
    "gtsave",
    "gtraidparticipants",
    "gtraidparticipantsyesterday",
];

#[derive(Clone, Default)]
pub struct Game {
    url: String,
    entries: Vec<(String, String)>,
}

impl Game {
    pub fn store(&mut self, url: &str, text: &str) -> Option<Vec<String>> {
        let items: Vec<&str> = text.split('&').filter(|item| !item.is_empty()).collect();

        if items.is_empty() {
            return None;
        }

        let keys: Vec<String> = items.iter().map(|item| get_key(item)).collect();

        if keys.iter().any(|key| key == "serverversion") {
            self.entries.clear();
        }

        let mut changed_items = Vec::new();

        for (item, key) in items.iter().zip(keys) {
            if !KEPT_KEYS.contains(&key.as_str()) {
                continue;
            }

            match self.entries.iter_mut().find(|entry| entry.0 == key) {
                Some(entry) if entry.1 == *item => continue,
                Some(entry) => entry.1 = item.to_string(),
                None => self.entries.push((key, item.to_string())),
            }

            changed_items.push(item.to_string());
        }

        // The query holds the session id, which must not leave the game
        self.url = url.split(['?', '#']).next().unwrap_or_default().to_string();

        Some(changed_items)
    }

    pub fn url(&self) -> &str {
        &self.url
    }

    pub fn character(&self) -> Option<String> {
        let entry = self
            .entries
            .iter()
            .find(|entry| entry.0 == "ownplayername")?;
        let name = entry.1.split_once(':')?.1;
        let host = self.url.split('/').nth(2)?;

        Some(format!("{host}/{name}"))
    }

    pub fn text(&self) -> String {
        let items: Vec<&str> = self.entries.iter().map(|entry| entry.1.as_str()).collect();

        items.join("&")
    }

    pub fn to_json(&self) -> String {
        format!(
            "{{\"url\":{},\"text\":{}}}",
            quote(&self.url),
            quote(&self.text())
        )
    }
}

pub(crate) fn get_key(item: &str) -> String {
    let name = item.split(':').next().unwrap_or_default();
    let characters: Vec<char> = name.chars().collect();

    let mut key = String::new();
    let mut index = 0;

    while index < characters.len() {
        let character = characters[index];

        if character == '(' {
            let digits = characters[index + 1..]
                .iter()
                .take_while(|next| next.is_ascii_digit())
                .count();

            if digits > 0 && characters.get(index + 1 + digits) == Some(&')') {
                index += digits + 2;
                continue;
            }
        }

        if character != ' ' {
            key.push(character);
        }

        index += 1;
    }

    key.split('.').next().unwrap_or_default().to_lowercase()
}

pub(crate) fn quote(text: &str) -> String {
    let mut quoted = String::with_capacity(text.len() + 2);

    quoted.push('"');

    for character in text.chars() {
        match character {
            '"' => quoted.push_str("\\\""),
            '\\' => quoted.push_str("\\\\"),
            character if (character as u32) < 0x20 => {
                quoted.push_str(&format!("\\u{:04x}", character as u32))
            }
            character => quoted.push(character),
        }
    }

    quoted.push('"');

    quoted
}
