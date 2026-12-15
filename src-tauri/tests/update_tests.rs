//! New versions: what is signed, what is newer and what is fetched.

use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use ring::rand::SystemRandom;
use ring::signature::{Ed25519KeyPair, KeyPair};
use scribeforge_lib::updates::install::{command_of, Kind, When};
use scribeforge_lib::updates::release::{self, Envelope, Installer, Release};
use scribeforge_lib::updates::{fetch, shelf, Source};
use sha2::{Digest, Sha256};

struct Signer(Ed25519KeyPair);

impl Signer {
    fn new() -> Self {
        let pkcs8 = Ed25519KeyPair::generate_pkcs8(&SystemRandom::new()).unwrap();
        Self(Ed25519KeyPair::from_pkcs8(pkcs8.as_ref()).unwrap())
    }
    fn public(&self) -> String {
        STANDARD.encode(self.0.public_key().as_ref())
    }
    fn sign(&self, signed: &str) -> Vec<u8> {
        let signature = STANDARD.encode(self.0.sign(signed.as_bytes()).as_ref());
        serde_json::to_vec(&Envelope { signed: signed.into(), signature }).unwrap()
    }
}

fn installer(url: &str, bytes: &[u8]) -> Installer {
    Installer { url: url.into(), size: bytes.len() as u64, sha256: hex::encode(Sha256::digest(bytes)) }
}

fn version(version: &str, file: Installer) -> Release {
    Release {
        version: version.into(),
        date: "2026-12-14".into(),
        notes: BTreeMap::from([("en".into(), vec!["Covers".into()]), ("es".into(), vec!["Cubiertas".into()])]),
        files: BTreeMap::from([("nsis".into(), file)]),
    }
}

fn folder(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("scribeforge-updates-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

/// A server that gives `body` to everyone, announcing `length` bytes.
fn serve(body: Vec<u8>, length: usize, status: &'static str) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = format!("http://{}", listener.local_addr().unwrap());
    std::thread::spawn(move || {
        for stream in listener.incoming() {
            let Ok(mut stream) = stream else { continue };
            let mut asked = Vec::new();
            let mut piece = [0u8; 1024];
            while !asked.windows(4).any(|w| w == b"\r\n\r\n") {
                match stream.read(&mut piece) {
                    Ok(n) if n > 0 => asked.extend_from_slice(&piece[..n]),
                    _ => break,
                }
            }
            let _ = write!(stream, "HTTP/1.1 {status}\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n");
            let _ = stream.write_all(&body);
        }
    });
    address
}

#[test]
fn only_our_signature_is_believed() {
    let (ours, other) = (Signer::new(), Signer::new());
    let keys = vec![ours.public()];
    let release = version("0.2.0", installer("https://example.com/a.exe", b"abc"));
    let text = serde_json::to_string(&release).unwrap();

    assert_eq!(release::open(&ours.sign(&text), &keys).unwrap(), release);
    assert!(release::open(&other.sign(&text), &keys).is_err());
    assert!(release::open(&ours.sign(&text), &[]).is_err());
    // A second key lets the first one be retired.
    assert!(release::open(&other.sign(&text), &[ours.public(), other.public()]).is_ok());

    // Changed after signing.
    let mut envelope: Envelope = serde_json::from_slice(&ours.sign(&text)).unwrap();
    envelope.signed = envelope.signed.replace("0.2.0", "9.9.9");
    assert!(release::open(&serde_json::to_vec(&envelope).unwrap(), &keys).is_err());
    assert!(release::open(b"<html>not found</html>", &keys).is_err());
    // A version that would not be safe in a file name.
    let odd = text.replace("0.2.0", "../../0.2.0");
    assert!(release::open(&ours.sign(&odd), &keys).is_err());
}

#[test]
fn only_newer_versions_count() {
    let of = |v: &str| version(v, installer("https://example.com/a.exe", b"abc"));
    assert!(release::is_newer(&of("0.2.0"), "0.1.0"));
    assert!(release::is_newer(&of("0.10.0"), "0.9.3"));
    assert!(release::is_newer(&of("1.0.0"), "1.0.0-beta.2"));
    assert!(!release::is_newer(&of("0.1.0"), "0.1.0"));
    assert!(!release::is_newer(&of("0.1.0"), "0.2.0"));
}

#[test]
fn the_announcement_and_the_installer_are_fetched() {
    let dir = folder("fetch");
    let bytes: Vec<u8> = (0..300_000u32).map(|n| (n % 251) as u8).collect();
    let url = serve(bytes.clone(), bytes.len(), "200 OK");
    let what = installer(&url, &bytes);
    let file = dir.join("a.exe");
    let mut seen = Vec::new();
    fetch::installer(&what, &file, &AtomicBool::new(false), |done| seen.push(done)).unwrap();
    assert_eq!(std::fs::read(&file).unwrap(), bytes);
    assert_eq!(seen.last(), Some(&(bytes.len() as u64)));
    assert!(fetch::is_whole(&what, &file));
    assert!(!dir.join("a.part").exists());

    assert_eq!(fetch::announcement(&serve(b"hello".to_vec(), 5, "200 OK")).unwrap(), b"hello");
    assert!(fetch::announcement(&serve(b"no".to_vec(), 2, "404 Not Found")).is_err());
    // Nobody is listening there.
    assert!(fetch::announcement("http://127.0.0.1:1/latest.json").is_err());
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn what_is_not_the_announced_file_is_thrown_away() {
    let dir = folder("damaged");
    let file = dir.join("a.exe");
    let go = AtomicBool::new(false);
    let good = b"the good installer".to_vec();
    let try_with = |served: Vec<u8>, length: usize| {
        let url = serve(served, length, "200 OK");
        let result = fetch::installer(&installer(&url, &good), &file, &go, |_| {});
        assert!(std::fs::read_dir(&dir).unwrap().next().is_none(), "something was left behind");
        result
    };
    // The same length, other contents.
    assert!(try_with(b"the evil installer".to_vec(), 18).is_err());
    // Longer, and cut short.
    assert!(try_with(b"the good installer and more".to_vec(), 27).is_err());
    assert!(try_with(b"the good".to_vec(), 18).is_err());

    // The user stopped it.
    let url = serve(good.clone(), good.len(), "200 OK");
    let stopped = fetch::installer(&installer(&url, &good), &file, &AtomicBool::new(true), |_| {});
    assert_eq!(stopped.unwrap_err().to_string(), fetch::STOPPED);
    // Addresses that are not safe are not even asked.
    for url in ["http://example.com/a.exe", "file:///c:/a.exe", "ftp://example.com/a.exe"] {
        assert!(fetch::installer(&installer(url, &good), &file, &go, |_| {}).is_err());
    }
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn a_fetched_version_waits_until_the_next_session() {
    let dir = folder("shelf");
    let signer = Signer::new();
    let source = Source { address: String::new(), keys: vec![signer.public()] };
    let release = version("0.2.0", installer("https://example.com/a.exe", b"installer"));
    let envelope = signer.sign(&serde_json::to_string(&release).unwrap());
    let file = shelf::installer_path(&dir, &release, Kind::Exe);
    assert_eq!(file.file_name().unwrap(), "ScribeForge-0.2.0-setup.exe");
    std::fs::write(&file, b"installer").unwrap();
    std::fs::write(dir.join("ScribeForge-0.1.5-setup.exe"), b"older").unwrap();
    shelf::keep(&dir, &envelope, &release, Kind::Exe).unwrap();
    assert!(!dir.join("ScribeForge-0.1.5-setup.exe").exists());

    let ready = |current: &str, kind| shelf::ready_in(&dir, &source, current, kind);
    assert_eq!(ready("0.1.0", Kind::Exe), Some(release.clone()));
    // Already installed, or of the other kind.
    assert_eq!(ready("0.2.0", Kind::Exe), None);
    assert_eq!(ready("0.1.0", Kind::Msi), None);
    // Somebody changed the file while it waited.
    std::fs::write(&file, b"INSTALLER").unwrap();
    assert_eq!(ready("0.1.0", Kind::Exe), None);
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn each_kind_is_installed_its_own_way() {
    let file = PathBuf::from("new.exe");
    let (program, args) = command_of(Kind::Exe, &file, When::Now);
    assert_eq!((program.as_str(), args.join(" ").as_str()), ("new.exe", "/P /R /UPDATE"));
    let (_, args) = command_of(Kind::Exe, &file, When::OnExit);
    assert_eq!(args.join(" "), "/S /UPDATE");
    let (program, args) = command_of(Kind::Msi, &PathBuf::from("new.msi"), When::Now);
    assert_eq!((program.as_str(), args.join(" ").as_str()), ("msiexec.exe", "/i new.msi /passive /norestart AUTOLAUNCHAPP=True"));
}

#[test]
fn the_built_in_source_is_right() {
    let source = Source::built_in();
    assert!(source.address.starts_with("https://"));
    for key in &source.keys {
        assert_eq!(STANDARD.decode(key).unwrap().len(), 32);
    }
}
