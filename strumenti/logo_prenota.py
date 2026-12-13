def svg(sfondo=None, scala=1.0, titolo=True):
    cx, cy, r = 208, 322, 86
    k = r/40
    def onda(x0,y0,rr,dy,op):
        X=cx+(x0-50)*k; Y=cy+(y0-50)*k
        return f'<path d="M{X:.1f} {Y:.1f} a{rr*k:.1f} {rr*k:.1f} 0 0 1 0 {dy*k:.1f}" fill="none" stroke="#D7263D" stroke-width="{7*k:.1f}" stroke-linecap="round"{f" opacity={chr(34)}{op}{chr(34)}" if op<1 else ""}/>'
    g = f'''<g transform="translate(256 256) scale({scala}) translate(-256 -256)">
<rect x="48" y="92" width="416" height="372" rx="52" fill="#F6F1E7"/>
<path d="M48 144 a52 52 0 0 1 52 -52 h312 a52 52 0 0 1 52 52 v40 h-416z" fill="#0E5A3A"/>
<rect x="138" y="52" width="36" height="84" rx="18" fill="#D9D2C3"/>
<rect x="338" y="52" width="36" height="84" rx="18" fill="#D9D2C3"/>
<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#g)"/>
<ellipse cx="{cx-r*0.33:.1f}" cy="{cy-r*0.43:.1f}" rx="{r*0.28:.1f}" ry="{r*0.18:.1f}" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 {cx-r*0.33:.1f} {cy-r*0.43:.1f})"/>
{onda(104,32,26,36,1)}
{onda(120,20,44,60,0.55)}
</g>'''
    bg = f'<rect width="512" height="512" fill="{sfondo}"/>' if sfondo else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">{"<title>Pallino Prenota</title>" if titolo else ""}<defs><radialGradient id="g" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FF8F8F"/><stop offset="0.38" stop-color="#D7263D"/><stop offset="1" stop-color="#7E0C1B"/></radialGradient></defs>{bg}{g}</svg>'''
open('pallino-prenota.svg','w').write(svg())
open('icona.svg','w').write(svg("#14181F", 0.86))
open('icona-maskable.svg','w').write(svg("#14181F", 0.70))
