// What the two pages of the site say about the version: its number, its size,
// the day it was built, the links and the fingerprint of the installer.

import fs from "node:fs";
import path from "node:path";

const UNITS_EN = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const DAYS_EN = [
    "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
    "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth",
    "twenty-first", "twenty-second", "twenty-third", "twenty-fourth", "twenty-fifth", "twenty-sixth", "twenty-seventh", "twenty-eighth", "twenty-ninth", "thirtieth",
    "thirty-first",
];
const NUMBERS_ES = [
    "", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
    "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte",
    "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve", "treinta",
    "treinta y uno", "treinta y dos", "treinta y tres", "treinta y cuatro", "treinta y cinco", "treinta y seis", "treinta y siete", "treinta y ocho", "treinta y nueve",
];
const TENS_EN = { 2: "twenty", 3: "thirty" };
const yearEn = (n) => [TENS_EN[Math.floor(n / 10)], UNITS_EN[n % 10]].filter(Boolean).join("-");
const monthOf = (date, lang) => date.toLocaleDateString(lang, { month: "long" });

/** For each page, what is looked for and what goes in its place. */
function changesOf(version, date, { size, sha256 }) {
    const mb = (size / 1048576).toFixed(1);
    const year = date.getFullYear() - 2000;
    if (year < 20 || year > 39) throw new Error("tools/release/pages.mjs only knows how to write the years up to 2039.");
    const number = String.raw`\d+\.\d+\.\d+`;
    const both = [
        [new RegExp(`ScribeForge_${number}_x64`, "g"), `ScribeForge_${version}_x64`, 4],
        [/(<code id="huella">)[0-9a-f]{64}/g, `$1${sha256}`, 1],
        [new RegExp(`(<p><b>ScribeForge</b> )${number}`, "g"), `$1${version}`, 1],
    ];
    return {
        "index.html": [
            ...both,
            [new RegExp(`Version ${number}, [\\d.]+ MB`, "g"), `Version ${version}, ${mb} MB`, 1],
            [new RegExp(`This is version ${number}`, "g"), `This is version ${version}`, 1],
            [new RegExp(`This (?:first )?version of <b>ScribeForge</b>, ${number}`, "g"), `This version of <b>ScribeForge</b>, ${version}`, 1],
            [/finished on the [a-z-]+ of [A-Z][a-z]+, two/g, `finished on the ${DAYS_EN[date.getDate() - 1]} of ${monthOf(date, "en")}, two`, 1],
            [/thousand [a-z-]+\. It is written/g, `thousand ${yearEn(year)}. It is written`, 1],
            [/takes up [\d.]+ MB/g, `takes up ${mb} MB`, 1],
        ],
        "es/index.html": [
            ...both,
            [new RegExp(`Versión ${number}, [\\d,]+ MB`, "g"), `Versión ${version}, ${mb.replace(".", ",")} MB`, 1],
            [new RegExp(`Es la versión ${number}`, "g"), `Es la versión ${version}`, 1],
            [new RegExp(`Esta (?:primera )?versión de <b>ScribeForge</b>, la ${number}`, "g"), `Esta versión de <b>ScribeForge</b>, la ${version}`, 1],
            [/se terminó de compilar el [a-zé ]+ de [a-z]+</g, `se terminó de compilar el ${NUMBERS_ES[date.getDate()]} de ${monthOf(date, "es")}<`, 1],
            [/de dos mil [a-zé ]+\. Está/g, `de dos mil ${NUMBERS_ES[year]}. Está`, 1],
            [/<span>[\d,]+ MB\./g, `<span>${mb.replace(".", ",")} MB.`, 1],
        ],
    };
}

/** The pages as they will be. Fails if one of them does not say something
 *  that is looked for, so that nothing is left half done. */
function changed(site, version, date, installer) {
    return Object.entries(changesOf(version, date, installer)).map(([rel, changes]) => {
        const file = path.join(site, rel);
        let text = fs.readFileSync(file, "utf8");
        for (const [find, put, times] of changes) {
            const found = text.match(find)?.length ?? 0;
            if (found !== times) throw new Error(`${rel} says ${found} times, and not ${times}, what ${find} looks for. Correct the page or tools/release/pages.mjs.`);
            text = text.replace(find, put);
        }
        return [file, text];
    });
}

export function checkPages(site, version, date) {
    changed(site, version, date, { size: 0, sha256: "" });
}

export function updatePages(site, version, date, installer) {
    for (const [file, text] of changed(site, version, date, installer)) fs.writeFileSync(file, text);
}
