#!/usr/bin/env python3
"""Media de la gasolina 95 y del gasóleo A en Canarias (Las Palmas + Santa Cruz de Tenerife).

Fuente: Geoportal de gasolineras del Ministerio para la Transición Ecológica
(datos abiertos). Escribe data/fuel-canarias.json con el precio medio actual y un
histórico diario que la web usa para calcular el ahorro frente al coche anterior.
La gasolina va en la raíz del JSON (como siempre) y el gasóleo A, con la misma forma, en «diesel».

Reserva: si el Ministerio no responde se usa Precioil (api.precioil.es), que publica los precios de
cada gasolinera. Comparada con el dato oficial de 31 días (nov-dic 2026), la media difiere como mucho 0,004 €/l.
"""
import json, os, sys, time, urllib.request
from datetime import date, datetime, timedelta, timezone

BASE = "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvincia/"
PROVINCES = {"laspalmas": "35", "tenerife": "38"}
# Histórico oficial por fecha (dd-mm-aaaa): sirve para rellenar días sin dato.
HIST = "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestresHist/FiltroProvincia/{fecha}/{pid}"
FIELDS = {"gasolina": ["Precio Gasolina 95 E5", "Precio Gasolina 95 E10"], "diesel": ["Precio Gasoleo A"]}
BACKUP_FIELD = {"gasolina": "Gasolina95", "diesel": "Diesel"}
NAMES = {"gasolina": "Gasolina 95", "diesel": "Gasóleo A"}
# Días hacia atrás en los que se buscan huecos: el servicio ha llegado a estar caído varias semanas seguidas.
GAP_DAYS = 60
# Todas las gasolineras de Canarias en una sola petición (radio de 300 km desde el centro del archipiélago).
BACKUP = "https://api.precioil.es/estaciones/radio?latitud=28.4&longitud=-15.8&radio=300&limite=1000"
BACKUP_PROVINCES = {"PALMAS (LAS)": "laspalmas", "SANTA CRUZ DE TENERIFE": "tenerife"}
MIN_STATIONS = 100   # por provincia (hay unas 250): con menos, la respuesta está incompleta y no se usa
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "fuel-canarias.json")


def fetch(url, tries=6):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (ev-manager-evo)", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(10 * (i + 1))
    raise RuntimeError(f"No se pudo descargar {url}: {last}")


def prices(data, fuel="gasolina"):
    out = []
    for st in data.get("ListaEESSPrecio", []):
        for f in FIELDS[fuel]:
            raw = (st.get(f) or "").strip().replace(",", ".")
            if raw:
                try:
                    v = float(raw)
                except ValueError:
                    continue
                if 0.8 < v < 3.5:
                    out.append(v)
                break
    return out


def backup_prices(now, data, fuel="gasolina"):
    """Precios por provincia desde la fuente de reserva; lanza RuntimeError si faltan datos o no son recientes."""
    out, limit, newest = {n: [] for n in BACKUP_PROVINCES.values()}, (now - timedelta(days=30)).strftime("%Y-%m-%d"), ""
    for st in data:
        name, seen = BACKUP_PROVINCES.get(st.get("provincia")), str(st.get("lastUpdate") or "")
        try:
            v = float(st.get(BACKUP_FIELD[fuel]) or 0)
        except (TypeError, ValueError):
            continue
        if name and 0.8 < v < 3.5 and seen >= limit:
            out[name].append(v)
            newest = max(newest, seen)
    if any(len(p) < MIN_STATIONS for p in out.values()):
        raise RuntimeError("la fuente de reserva no trae todas las gasolineras")
    if newest < (now - timedelta(days=2)).strftime("%Y-%m-%d"):
        raise RuntimeError(f"la fuente de reserva tampoco se actualiza (último dato: {newest})")
    return out


def mean(p):
    return round(sum(p) / len(p), 3) if p else None


def day_averages(day):
    """Media de cada combustible en las dos provincias un día pasado; None si el servicio no tiene datos."""
    data = [fetch(HIST.format(fecha=day.strftime("%d-%m-%Y"), pid=pid), tries=2) for pid in PROVINCES.values()]
    return {fuel: mean([v for d in data for v in prices(d, fuel)]) for fuel in FIELDS}


def backfill(hists, start, end, limit=70):
    """Añade a los históricos (uno por combustible) los días sin dato entre start y end con el precio oficial de ese día.
    Nunca inventa: si el servicio no responde o no hay precios, el día se deja vacío."""
    have = {fuel: {h["date"] for h in hist} for fuel, hist in hists.items()}
    asked, fails, day = 0, 0, start
    while day <= end and asked < limit and fails < 3:
        key = day.strftime("%Y-%m-%d")
        missing = [fuel for fuel in hists if key not in have[fuel]]
        if missing:
            try:
                avgs = day_averages(day)
            except Exception as e:  # noqa: BLE001
                print(f"  {key}: sin datos históricos ({e})", file=sys.stderr)
                fails += 1
                day += timedelta(days=1)
                continue
            fails = 0
            asked += 1
            for fuel in missing:
                if avgs[fuel]:
                    hists[fuel].append({"date": key, "price": avgs[fuel]})
                    print(f"  {key}: {NAMES[fuel]} {avgs[fuel]} €/l (histórico oficial)")
            time.sleep(1)
        day += timedelta(days=1)
    return hists


def download(now):
    """{combustible: {provincia: precios}} y la fuente usada (None = Ministerio). Sin gasolina no hay datos; el gasóleo puede faltar."""
    try:
        raw = {name: fetch(BASE + pid, tries=3) for name, pid in PROVINCES.items()}
        found = {fuel: {name: prices(d, fuel) for name, d in raw.items()} for fuel in FIELDS}
        if not all(found["gasolina"].values()):
            raise RuntimeError("respuesta sin precios")
        return {f: p for f, p in found.items() if all(p.values())}, None
    except RuntimeError as e:
        print(f"Ministerio no disponible ({e}); se usa la fuente de reserva")
    data = fetch(BACKUP, tries=3)
    found = {"gasolina": backup_prices(now, data)}
    try:
        found["diesel"] = backup_prices(now, data, "diesel")
    except RuntimeError as e:
        print(f"::warning::Sin gasóleo en la fuente de reserva ({e})")
    return found, "Precioil"


def main():
    now = datetime.now(timezone.utc)
    try:
        found, via = download(now)
    except Exception as e:  # noqa: BLE001
        # El servicio del Ministerio a veces devuelve 503 durante días: no es un fallo nuestro.
        # Se sale sin error y sin tocar el JSON; el próximo día que responda, rellena los huecos (últimos GAP_DAYS días).
        print(f"::warning::Ni el Ministerio ni la fuente de reserva están disponibles; se reintenta en la próxima ejecución ({e})")
        return 0
    today = now.strftime("%Y-%m-%d")
    try:
        with open(OUT, encoding="utf-8") as fh:
            old = json.load(fh)
    except Exception:  # noqa: BLE001
        old = {}
    olds = {"gasolina": old, "diesel": old.get("diesel") or {}}
    hists = {}
    for fuel, o in olds.items():
        hists[fuel] = [h for h in o.get("history", []) if h.get("date") != today or fuel not in found]
        if fuel in found:
            avg = mean([v for p in found[fuel].values() for v in p])
            hists[fuel].append({"date": today, "price": avg, **({"via": via} if via else {})})
    # Huecos: los últimos GAP_DAYS días siempre; y desde BACKFILL_FROM (AAAA-MM-DD) si se indica al lanzar la acción a mano.
    hoy = now.date()
    desde = hoy - timedelta(days=GAP_DAYS)
    if os.environ.get("BACKFILL_FROM"):
        try:
            desde = min(desde, date.fromisoformat(os.environ["BACKFILL_FROM"].strip()))
        except ValueError:
            print("BACKFILL_FROM no válido; se ignora", file=sys.stderr)
    if not via:   # el histórico oficial es del mismo servicio: si está caído, no se intenta
        backfill(hists, desde, hoy - timedelta(days=1))

    def block(fuel):
        hist = sorted(hists[fuel], key=lambda h: h["date"])[-730:]
        if fuel not in found:   # hoy no hay dato: se conserva lo último publicado
            return {**olds[fuel], "history": hist} if olds[fuel] else None
        per = found[fuel]
        return {
            **({"via": via} if via else {}),
            "updated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "price": mean([v for p in per.values() for v in p]),
            "stations": sum(len(p) for p in per.values()),
            "provinces": {name: {"price": mean(p), "stations": len(p)} for name, p in per.items()},
            "history": hist,
        }

    diesel = block("diesel")
    doc = {
        "fuel": NAMES["gasolina"],
        "area": "Canarias (Las Palmas + Santa Cruz de Tenerife)",
        "source": "Ministerio para la Transición Ecológica - Geoportal de gasolineras",
        **block("gasolina"),
        **({"diesel": {"fuel": NAMES["diesel"], **diesel}} if diesel else {}),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print("Canarias: " + ", ".join(f"{NAMES[f]} {mean([v for p in per.values() for v in p])} €/l" for f, per in found.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
