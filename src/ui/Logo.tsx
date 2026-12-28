/** O "A" que segura uma barra no travessão, com o nome ao lado. O ícone do celular usa o mesmo desenho (public/icones/icone.svg). */
export const Logo = ({ grande }: { grande?: boolean }) => (
  <span class={`logo ${grande ? 'grande-logo' : ''}`}>
    <svg viewBox="0 0 200 170" aria-hidden="true">
      <path d="M78 6h44l54 158h-42L100 58 66 164H24z" fill="var(--tinta)" />
      <rect x="2" y="104" width="196" height="13" rx="3" fill="var(--tinta)" stroke="var(--piso)" stroke-width="5" />
      <rect x="8" y="78" width="15" height="65" rx="5" fill="var(--vermelha)" /><rect x="177" y="78" width="15" height="65" rx="5" fill="var(--vermelha)" />
    </svg>
    <span>Awesome {grande && <br />}Shape</span>
  </span>
)
