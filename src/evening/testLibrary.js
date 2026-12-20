// A small library for the evening tests: the worked example of the spec (jazz, a
// Barolo, a Chablis on the wish list) plus the edges the rules must handle.

import { createWine } from "../wine/wineSchema.js";
import { createRecord } from "../vinyl/recordSchema.js";

export const YEAR = 2026;

const wine = (extra) => createWine({ addedAt: "2026-01-01T00:00:00.000Z", status: "smakt", ...extra });
const tracks = (...mins) => mins.map((m, i) => ({ position: `${i < mins.length / 2 ? "A" : "B"}${i + 1}`, title: `T${i}`, duration: `${m}:00`, artists: "", credits: "", heading: false }));

export function library() {
  const wines = [
    wine({ id: "cava", name: "Cava Brut Reserva", type: "Musserende", quantity: 2, myScore: 7 }),
    wine({ id: "morgon", name: "Morgon Côte du Py", type: "Rødvin", vintage: 2021, quantity: 1, grapes: ["Gamay"], myScore: 8, foodPairing: "Lyst kjøtt, Svinekjøtt" }),
    wine({ id: "barolo", name: "Barolo", type: "Rødvin", vintage: 2018, quantity: 2, grapes: ["Nebbiolo"], myScore: 9, foodPairing: "Storfe, Ost" }),
    wine({ id: "old", name: "Rioja Gran Reserva", type: "Rødvin", vintage: 2006, quantity: 1, characteristics: "Fylde, 9 av 12" }),
    wine({ id: "riesling", name: "Riesling Kabinett", type: "Hvitvin", vintage: 2021, quantity: 3, myScore: 8 }),
    wine({ id: "chablis", name: "Chablis Premier Cru", type: "Hvitvin", vintage: 2022, quantity: 0, status: "ønske", priceNOK: 459 }),
    wine({ id: "gem", name: "Langhe Nebbiolo", type: "Rødvin", vintage: 2022, quantity: 0, myScore: 9, priceNOK: 280, notes: "x", myNotes: "secret note" }),
    wine({ id: "meh", name: "Husets rød", type: "Rødvin", quantity: 0, myScore: 4 }),
  ];
  const records = [
    createRecord({ id: "getz", artist: "Stan Getz & João Gilberto", title: "Getz/Gilberto", originalYear: 1964, genres: ["Jazz"], styles: ["Bossa Nova"], tracks: tracks(8, 9, 8, 9) }),
    createRecord({ id: "kob", artist: "Miles Davis", title: "Kind of Blue", originalYear: 1959, genres: ["Jazz"], styles: ["Modal"], tracks: tracks(9, 8, 8, 5, 10, 9) }),
    createRecord({ id: "mingus", artist: "Charles Mingus", title: "The Black Saint and the Sinner Lady", originalYear: 1963, genres: ["Jazz"], styles: ["Free Jazz"], tracks: tracks(10, 9, 10, 10) }),
    createRecord({ id: "silent", artist: "Miles Davis", title: "In a Silent Way", originalYear: 1969, genres: ["Jazz"], styles: ["Fusion"], tracks: tracks(18, 20) }),
    createRecord({ id: "dis", artist: "Jan Garbarek", title: "Dis", originalYear: 1977, genres: ["Jazz"], styles: ["Contemporary Jazz"] }),
    createRecord({ id: "love", artist: "John Coltrane", title: "A Love Supreme", originalYear: 1965, genres: ["Jazz"], styles: ["Free Jazz"], status: "wishlist", barcode: "0602537" + "123456", tracks: tracks(9, 9, 8, 9) }),
    createRecord({ id: "pink", artist: "Nick Drake", title: "Pink Moon", originalYear: 1972, genres: ["Rock"], styles: ["Folk"] }),
    createRecord({ id: "punk", artist: "The Clash", title: "London Calling", originalYear: 1979, genres: ["Rock"], styles: ["Punk"], energy: 5 }),
  ];
  return { wines, records };
}
