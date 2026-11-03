# CyberPek Neón

Carreras de naves cyberpunk de neón en 3D para el navegador y el móvil. Es un juego de Peka (Pekapro).

**Jugar:** https://pekapro-lab.github.io/cyberpek-neon/

- 5 naves (Valkyrie X-09, Spectre V-12, Titan K-88, Neon Viper S-4 y Omega Solaris), 4 pilotos y 4 circuitos: Neo-Tokyo Overdrive, Cinturón de Orión, Nexus Cyber-Core y Anillo Solaris Prime.
- 5 rivales con IA y tres dificultades: Fácil, Normal y Difícil.
- Turbo, freno, escudo, placas de aceleración, colisiones, chispas, estelas y bloom de neón.
- Banda sonora original de Peka Música, con un tema de menú, un bucle por circuito, cuenta atrás y victoria. Tiene volumen y silencio propios.
- Los récords se guardan en el dispositivo. No hay servidores ni servicios de pago.

## Controles
- **Móvil:** ◀ ▶ para dirigir, más los botones TURBO, FRENO y ESCUDO.
- **Teclado:** ←/→ o A/D para dirigir, ESPACIO/W turbo, S/↓ freno, E/Shift escudo y P para pausar.
- **Calidad:** se cambia en el menú o con `?q=low|med|high`.

## Desarrollo
```bash
npm ci
npm run dev        # servidor local
npm run build      # compila a dist/
```
GitHub Pages se publica solo desde `main` con un workflow de Actions (`VITE_BASE=/cyberpek-neon/`).

Hecho con Vite y Three.js. Los créditos están en [CREDITS.md](CREDITS.md).

## Licencia
Código bajo [AGPL-3.0](LICENSE). La música tiene sus propios términos (ver CREDITS.md).
