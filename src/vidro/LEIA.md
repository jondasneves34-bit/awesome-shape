# Vidro

`kit/` vem de [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) (MIT, `kit/LICENSE.txt`), versão `64e8148`: só o motor em WebGL2, `GlassLayer` e `GlassLens`. Os componentes prontos do repositório pedem React, Tailwind e UI SDK, que o app não usa.

Não edite `kit/`. São quatro mudanças em relação ao original, marcadas com "Awesome Shape":

- `glass-layer.tsx`: `GlassStyles` não desenha nada. `Vidro.tsx` põe as regras na página uma vez.
- `glass-lens.tsx`: o texto sob a lente usa a largura medida na página, porque o canvas ignora `font-stretch`.
- `engine.ts`: `compiled()` diz se os shaders terminaram de compilar, para o vidro só entrar depois disso.
- `engine.ts`: `LAST` vazio. Eram dois shaders de reserva, os mais pesados, que o app não usa. Se um vidro novo pedir outra parte do shader, ponha em `motor.prepare` (`Vidro.tsx`).

`react.ts` liga o kit ao Preact. O `preact/compat` não entra porque mudaria o `onChange` dos campos do app.
