# 🚗⚡ EV Manager Evo — BYD Atto 3 EVO

Gestor integral web de tu **BYD Atto 3 EVO**: cargas, mantenimiento, revisiones y notas. Todo en **un único archivo HTML** sin necesidad de servidor.

## ✨ Características

### 📊 Dashboard Inteligente
- Visualización del coche en tiempo real
- Estado de revisiones (próxima, vencida, completada)
- Últimas cargas registradas
- Gasto total acumulado
- Información de batería y consumo medio
- Enlaces rápidos personalizables (3 columnas)
- Gráfico de consumo por carga

### ⚡ Gestión de Cargas
- Registro de kWh y coste
- **Precios automáticos:**
  - Casa: tarifa editable en Configuración (0,114 €/kWh de inicio)
  - Trabajo: GRATIS (0 €)
  - Otros: editable
- Ubicación (Casa, Trabajo, Electrolinera personalizada)
- Historial en tarjetas (móvil), tabla con columnas (tablet y escritorio) y filas grandes en Modo coche
- Registrar y editar cargas en una ventana
- Resumen: ahorro vs gasolina con su base, cargas, kWh y €/kWh
- Datos estimados siempre marcados con «≈» y subrayado punteado; al tocar, pasar el ratón o enfocar
  se explica la base del cálculo con tus cifras. Sin marca = introducido por ti

### 🔋 Lecturas del coche (Configuración)
- Ficha para copiar cada pocos días los datos de la app de BYD («Consumo de energía»): km totales, consumo acumulado y, opcional, el reciente
- Muestra la fecha y hora de la última actualización y avisa («Toca actualizar») pasados 7 días
- Con dos lecturas calcula el consumo real entre ellas (energía = consumo × km) y guarda el historial
- La última lectura es el consumo del coche que usa el resto de la app

### 🔧 Mantenimiento
- Registro por tipo (frenos, neumáticos, batería, filtros, etc.)
- Coste, fecha y notas
- Historial con estado del último servicio
- Resumen de gastos

### 📋 Revisiones Preventivas
- Calendario BYD precargado (cada 30.000 km / 24 meses)
- Estados: vencida, próxima, completada
- Descripción de tareas por revisión
- Alertas visuales y notificaciones del navegador

### 🛞 Neumáticos (en Documentos)
- Juegos con sus km (se cierran al cambiar de juego), edad por DOT, presiones, dibujo y próxima rotación

### 📅 Avisos al calendario, autonomía e informe
- `.ics` con las caducidades y revisiones que tienen fecha, a las 10:00 y con aviso previo
- Autonomía real en Datos, con el consumo de las últimas lecturas del coche
- Informe para imprimir o guardar en PDF desde Datos

### ⬇️ Descargas (en Documentos)
- Pestaña con fondos de pantalla para descargar (JPG 2560×1600, en `public/descargas/`): brillo desde abajo; halos, líneas y aros; paisajes y cielo; formas y texturas; y arcos y anillos, en secciones desplegables
- Para añadir más fondos de la web, copia el archivo a esa carpeta y añádelo a `DOWNLOADS` en `index.html`

### 📝 Notas
- Notas libres con etiquetas
- Filtrado por etiqueta y búsqueda
- Almacenamiento local persistente

### 📊 Estadísticas
- Selector de periodo (Todo, 12 meses, Este año, Este mes) con variación frente al periodo anterior
- Destacadas: ahorro vs gasolina, coste por km y consumo
- Consumo: el mismo que en Inicio (el que mide el coche; si no hay lecturas, por % de batería), con el equivalente de la red al lado
- Coste por km: cargas, taller y los importes de los documentos (seguro, ITV, facturas, multas). El seguro y la ITV se reparten por días entre su fecha y su caducidad; no cuentan los marcados «No contar» ni los de 5.000 € o más, que se toman por la compra del coche
- Km por mes: salen de cargas, taller, lecturas del coche y cuentakilómetros, y suman los km totales
- Gasto mensual apilado (energía + mantenimiento) con media y proyección anual
- Bloques de Energía, Dinero y Vehículo (km recorridos, CO₂ evitado, antigüedad)
- kWh y km por mes, consumo por tramo y ahorro acumulado
- Reparto por lugar/tipo de carga y tabla ordenable
- Récords del periodo

### ⚙️ Configuración
- Ficha destacada de **lecturas del coche** (fecha y hora de la última actualización, km, consumo acumulado y reciente) y ventana para actualizarlas
- **Tu coche y tus precios** como fichas que se editan con un toque y se guardan al momento (sin formulario): versión, fecha de compra, tarifa, consumo de respaldo, y tu coche anterior (marca y modelo, gasolina o diésel, consumo y taller): cambiarlo solo afecta a las cargas nuevas
- **Tarifa de casa** editable: se aplica a las cargas nuevas; cada carga conserva la que tenía al registrarse
- Sincronización con Drive que une los cambios de varios dispositivos registro a registro; solo pregunta si el mismo dato se cambió en dos sitios
- Datos y copia: sincronización con Drive, exportar/importar y fecha de la última copia de seguridad

### 🎨 Interfaz Moderna
- Diseño **multicolor con gradientes** modernos (cyan, verde neón, rosa)
- **Completamente responsive** (escritorio, tablet, móvil)
- En el móvil: botón **+** en el centro del menú (carga, lectura, documento, nota o enlace) y tarjeta de batería en Inicio, con el % estimado desde la última carga y los km que quedan. Enlaces está en «⋮» y en Inicio
- Tema y diseño de Inicio en «⋮» → «Tema»: 12 temas y dos diseños, **Moderno** (la foto a la vista, cuatro cifras abajo y accesos a la derecha) y **Clásico** (tarjetas a los dos lados). Se guarda en cada dispositivo
- Fondo de pantalla en Configuración: fotos (`images/fondos/`) o fondos de estudio (`images/estudio/`: halos, puestas de sol y aros, con el coche recortado encima); fijo o al azar
- Iconos grandes y claros (optimizado para pantalla de coche)
- Transiciones suaves y efectos hover

## 🚀 Uso

### Sin Instalación
1. Descarga `index.html`
2. Abre en tu navegador (doble clic o arrastra)
3. Configura tu vehículo
4. ¡Empieza a registrar!

### Con Servidor Local
```bash
cd ev-manager-evo
python3 -m http.server 8888
# Abre http://localhost:8888
```

## 💾 Almacenamiento

- **Datos guardados localmente** en tu navegador (`localStorage`)
- Nada se envía a servidores
- Exporta/importa JSON para backup o cambiar dispositivo

## ⚙️ Configuración

1. Ve a **Configuración**
2. Rellena:
   - Versión (Design RWD o Excellence AWD)
   - VIN
   - Kilometraje actual
   - Fecha de compra
   - Consumo medio (kWh/100km)
   - Tarifa eléctrica (€/kWh)

3. Activa los avisos desde la campana (opcional; salen al tener la aplicación abierta)

## 🎯 Precios Automáticos en Cargas

Al seleccionar ubicación de carga:

| Ubicación | Precio |
|-----------|--------|
| Casa | 0,114 €/kWh (editable) |
| Trabajo | 0,00 € (GRATIS) |
| Otros | Manual (editable) |

**Tipo de carga:** lenta (10 % de pérdidas) o rápida en corriente continua (5 %, estimado a partir de las [pruebas del ADAC](https://presse.adac.de/meldungen/adac-ev/technik/e-auto-am-schnelllader-so-viel-energie-geht-zwischen-ladesaeule-und-akku-verloren.html)). Cada carga guarda sus pérdidas al registrarse; las anteriores a esta opción siguen con el 10 %.

El precio se calcula automáticamente:
```
25 kWh en Casa → 2.85 € (automático)
30 kWh en Trabajo → 0.00 € (gratis)
20 kWh Electrolinera → Tú ingresas el precio
```

## 📱 Responsive Design

```
Escritorio   → Coche + Info lado a lado, Quicklinks 3 cols
Tablet       → Stack vertical, Quicklinks 2 cols
Móvil        → Full stack, Quicklinks 1 col
```

## 🔋 Especificaciones BYD Atto 3 EVO

- **Batería:** Blade Battery 74,8 kWh (Cell to Body)
- **Versiones:**
  - Design (RWD): 313 CV, 510 km WLTP
  - Excellence (AWD): 449 CV, 470 km WLTP
- **Carga:** 800V, hasta 220 kW DC
- **Garantía:** 6 años / 150.000 km (batería 8 años / 250.000 km)

## 🛠️ Tecnología

- HTML5 + CSS3 + Vanilla JavaScript
- Sin dependencias externas para funcionar (tipografías Plus Jakarta Sans y Exo 2 alojadas en `fonts/`, licencia SIL OFL)
- PWA compatible (manifest.json incluido)

## 📊 Archivos

```
├── index.html          # App completa (self-contained)
├── manifest.json       # Metadatos PWA
├── README.md           # Este archivo
├── data/
│   └── revisions-schedule.json  # Calendario de revisiones
```

## 📦 Convertir a APK

El archivo `index.html` es compatible con:
- PWABuilder
- Capacitor
- Cordova
- Android WebView

Incluye `manifest.json` básico. Para iconos PNG profesionales:
- 192×192 px
- 512×512 px

## 🔒 Privacidad

✅ **Todos los datos se guardan localmente en tu navegador**
✅ No hay servidor propio ni cuentas: la sincronización con Google Drive es opcional y usa solo la carpeta privada de la app (`drive.appdata`) del Drive de **quien inicia sesión**. Si en un dispositivo entra otra cuenta, no se mezcla ni se sube nada sin preguntar
✅ El lector de capturas de BYD funciona en tu dispositivo; la imagen no se envía a ningún sitio
✅ Exporta/importa para cambiar dispositivo
✅ Borra los datos cuando quieras (limpia tu navegador)

## 🤝 Contribuir

¿Mejoras? ¿Bugfixes? ¡Abierto a PRs!

## 📄 Licencia

MIT

## ⚖️ Aviso legal

Proyecto personal e independiente. **No está afiliado, patrocinado ni respaldado por BYD** ni por ninguna otra marca mencionada; los nombres y marcas pertenecen a sus titulares. Los intervalos de mantenimiento son orientativos: consulta siempre el manual oficial. Precio de la gasolina: datos abiertos del Ministerio para la Transición Ecológica (Geoportal de gasolineras); si su servicio no responde, los mismos precios a través de [Precioil](https://precioil.es).

## 🔗 Enlaces

- [Manual BYD oficial](https://www.byd.com/es-es/service-maintenance/owners-manual.html)
- [PlugShare](https://www.plugshare.com/)
- [Electromaps](https://www.electromaps.com/)

---

**Última actualización:** Noviembre 2026

Hecho con ❤️ para propietarios del BYD Atto 3 EVO

## 🧪 Pruebas

Comprueban los cálculos (km, consumo, pérdidas de carga y ahorro) con las funciones reales de `index.html`. No instalan nada; hace falta Node 20 o posterior:

```bash
node --test tests/*.test.js
```

GitHub las ejecuta en cada subida.

## 🔒 Seguridad

- La página solo puede cargar código de esta web y de Google, y solo conectarse con ellas (política CSP).
- Los adjuntos se abren aquí solo si son PDF o fotos; los demás se descargan.
- El lector de capturas está en `vendor/`, con sus huellas comprobadas en las pruebas.
- Dentro de otra página, la web no se muestra.

## ♿ Accesibilidad y peso

- Las ventanas se cierran con Escape, el tabulador no se sale de ellas y al cerrar se vuelve a donde estabas.
- Los logos de los enlaces están en `icons/logos.js` y solo se piden cuando hacen falta.

## 📊 Datos

- Todo se calcula al mostrarse, con los valores guardados en cada carga: abrir la pestaña no modifica nada.
- «Cada 100 km» usa los km del cuentakilómetros; «Frente a tu coche anterior» usa los km que salen de los kWh de cada carga.
- La previsión suma la energía al ritmo de los últimos 90 días y las renovaciones de seguro e ITV.
- La batería no se valora hasta tener 20 cargas lentas válidas y 300 días de diferencia.
