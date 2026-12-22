# Notas para trabajar en este repositorio

## Trato con el usuario
- El usuario es **una sola persona**: se le habla siempre de **tú**, en singular («tienes», «dime», «tus datos»). Nunca «ustedes» ni «vosotros», ni en el chat ni en los textos de la web.

## Despliegue
- Todo cambio se sube **siempre también a `master`** (además de a la rama de trabajo), sin esperar a que se pida cada vez: `git push origin HEAD:master`.

## Número de versión
- Cada cambio que se suba a `master` y toque `index.html` debe **actualizar `APP_VERSION`** (cerca del inicio del script, junto a `VEHICLE_BATTERY_KWH`).
- Formato: `AAAAMMDDHHMM` con la fecha y hora **reales** (hora de Canarias) del cambio. Se muestra como `v202610300952`.
- **Nunca escribir la versión a mano ni inventarla.** Ejecutar `scripts/bump-version.sh` justo antes de cada commit que toque `index.html` (usa `date` con `TZ=Atlantic/Canary`). Al empezar a trabajar, ejecutar una vez `git config core.hooksPath .githooks`: el hook `pre-commit` lo hace solo como red de seguridad.
- Si al comprobar la hora real resulta menor que la última versión publicada, se usa igualmente la real (no se fabrica una hora posterior).
- Se ve al pie de la foto de Inicio (ordenador y coche, no en móvil) y en Configuración («Versión de la web») y sirve para comprobar que el despliegue es el último.

## Principio: el pasado no cambia nunca
- Lo que ya está registrado (cargas, mantenimiento…) no debe reescribirse por cambiar ajustes ni por añadir datos nuevos.
- Cada carga guarda al registrarse lo que influye en sus cifras: `cons` (consumo kWh/100 km), `refL` (consumo del León, l/100 km), `rate` (tarifa €/kWh) y `fuelPrice` (gasolina del día). Los cálculos usan esos valores y, solo si faltan, los ajustes actuales.
- Si añades un cálculo derivado, que cada elemento use sus propios datos y no un valor global que cambie con el tiempo.
- Única excepción: el precio de la gasolina. Si no hay dato real de ese día se guarda estimado (`fuelEst: true`: media de los 7 últimos días con dato, o el último conocido si es hoy), se marca como estimado en la web y se sustituye por el real en cuanto existe (`freezeFuelPrices`).
