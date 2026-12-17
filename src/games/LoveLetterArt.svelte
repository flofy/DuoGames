<script>
  let { type = 'princess', compact = false } = $props();
  const labels = {
    guard: 'Éclaireur', priest: 'Sage du jardin', baron: 'Duelliste des clairières',
    handmaid: 'Gardienne des vergers', prince: 'Messagère des fleurs', king: 'Régent solaire',
    countess: 'Conseillère des papillons', princess: 'Héritière des fleurs'
  };
</script>

<svg class:compact viewBox="0 0 240 172" role="img" aria-label={labels[type] ?? 'Illustration Love Letter'} xmlns="http://www.w3.org/2000/svg">
  <circle cx="120" cy="73" r="55" fill="#e7c77b" opacity=".34"/>
  <circle cx="120" cy="73" r="42" fill="none" stroke="#e7c77b" stroke-width="1.5" opacity=".7"/>
  <path d="M0 146 Q38 112 74 143 T150 137 T240 143 V172 H0Z" fill="#254f3d" opacity=".17"/>
  <path d="M13 163 Q30 128 46 145 Q42 119 61 113 Q69 139 49 153 M226 166 Q210 130 195 145 Q199 119 180 113 Q172 139 192 153" fill="none" stroke="#4d815d" stroke-width="4" stroke-linecap="round"/>
  {#if type === 'guard'}
    <path d="M88 143 L96 88 Q120 67 144 88 L152 143Z" fill="#47795a"/>
    <path d="M94 97 Q120 77 146 97 L137 117 H103Z" fill="#d5a85e"/>
    <circle cx="120" cy="72" r="19" fill="#d7a66c"/>
    <path d="M99 70 Q101 43 122 48 Q143 48 143 73 Q131 59 120 62 Q108 60 99 70" fill="#315944"/>
    <path d="M155 140 L169 54" stroke="#795b37" stroke-width="5" stroke-linecap="round"/>
    <path d="M169 57 Q145 49 151 29 Q176 30 169 57 Q194 40 205 58 Q190 77 169 57" fill="#79a96c"/>
    <path d="M108 74 Q113 70 117 74 M124 74 Q129 70 133 74" stroke="#493d2d" stroke-width="2" fill="none"/>
  {:else if type === 'priest'}
    <path d="M81 144 Q86 98 120 98 Q154 98 159 144Z" fill="#527e68"/>
    <circle cx="120" cy="73" r="22" fill="#dcae7a"/>
    <path d="M97 66 Q99 42 121 44 Q144 45 144 68 L137 60 L104 61Z" fill="#e7dfc3"/>
    <path d="M102 72 Q112 65 119 72 M122 72 Q130 65 138 72" stroke="#385744" stroke-width="3" fill="none"/>
    <circle cx="110" cy="73" r="8" fill="none" stroke="#5d785f" stroke-width="2"/><circle cx="131" cy="73" r="8" fill="none" stroke="#5d785f" stroke-width="2"/>
    <path d="M107 116 Q120 105 133 116 L143 137 H97Z" fill="#d9c99c"/>
    <path d="M108 119 Q120 126 132 119" stroke="#a27e4e" stroke-width="2" fill="none"/>
    <path d="M78 137 Q93 119 106 139 M162 137 Q147 119 134 139" stroke="#d7bd75" stroke-width="4" fill="none"/>
  {:else if type === 'baron'}
    <path d="M84 143 Q91 92 120 92 Q149 92 156 143Z" fill="#3f6650"/>
    <circle cx="120" cy="73" r="21" fill="#c99568"/>
    <path d="M99 67 Q104 44 120 48 Q138 43 142 68 L133 62 L107 62Z" fill="#5a4536"/>
    <path d="M91 125 L151 78 M149 125 L89 78" stroke="#d7b66e" stroke-width="5" stroke-linecap="round"/>
    <path d="M91 77 Q70 56 77 39 Q101 43 91 77 M149 77 Q170 56 163 39 Q139 43 149 77" fill="#80a66e" stroke="#41694d" stroke-width="2"/>
    <path d="M115 73 L125 73" stroke="#493d2d" stroke-width="2"/>
  {:else if type === 'handmaid'}
    <path d="M82 145 Q88 97 120 97 Q152 97 158 145Z" fill="#6d9270"/>
    <circle cx="120" cy="72" r="21" fill="#e0b486"/>
    <path d="M97 68 Q100 44 120 45 Q141 45 143 68 Q131 57 120 59 Q108 57 97 68" fill="#d7cba4"/>
    <path d="M103 101 Q120 89 137 101 L145 143 H95Z" fill="#d6b77c"/>
    <path d="M120 111 L120 148 M102 119 Q120 131 138 119" stroke="#fff1d2" stroke-width="3" fill="none"/>
    <path d="M74 91 Q55 71 72 54 Q91 68 74 91 M166 91 Q185 71 168 54 Q149 68 166 91" fill="#83ad79"/>
    <path d="M120 20 L120 37 M111 28 L129 28" stroke="#d6a957" stroke-width="3" stroke-linecap="round"/>
  {:else if type === 'prince'}
    <path d="M84 144 Q89 96 120 96 Q151 96 156 144Z" fill="#49795b"/>
    <circle cx="120" cy="74" r="21" fill="#e0b483"/>
    <path d="M99 68 Q103 43 120 48 Q139 44 142 69 L130 61 L107 62Z" fill="#9b754b"/>
    <path d="M101 99 L120 88 L139 99 L146 144 H94Z" fill="#b77b4f"/>
    <path d="M106 111 L120 119 L134 111" stroke="#e9d39a" stroke-width="3" fill="none"/>
    <path d="M91 53 Q81 34 99 28 Q104 45 91 53 M120 43 Q106 21 120 14 Q134 21 120 43 M149 53 Q136 34 153 28 Q159 45 149 53" fill="#e0b85f"/>
    <circle cx="120" cy="34" r="5" fill="#8cae75"/>
  {:else if type === 'king'}
    <path d="M80 145 Q88 96 120 96 Q152 96 160 145Z" fill="#345e48"/>
    <circle cx="120" cy="73" r="22" fill="#d6a577"/>
    <path d="M98 68 Q99 43 120 45 Q141 43 142 68 Q131 57 120 60 Q109 57 98 68" fill="#55422f"/>
    <path d="M92 59 L101 30 L119 48 L137 29 L148 59Z" fill="#d5aa4f" stroke="#8f6c37" stroke-width="2"/>
    <circle cx="101" cy="35" r="4" fill="#e9dba7"/><circle cx="137" cy="34" r="4" fill="#e9dba7"/>
    <path d="M105 107 Q120 120 135 107 L142 143 H98Z" fill="#e2c47f"/>
    <path d="M120 113 L120 143" stroke="#a27c43" stroke-width="3"/>
  {:else if type === 'countess'}
    <path d="M81 145 Q87 98 120 98 Q153 98 159 145Z" fill="#765d70"/>
    <circle cx="120" cy="73" r="21" fill="#e0b68a"/>
    <path d="M97 70 Q97 42 120 43 Q143 42 143 70 Q131 55 120 58 Q109 55 97 70" fill="#594b47"/>
    <path d="M102 100 L120 88 L138 100 L147 145 H93Z" fill="#a96e82"/>
    <path d="M102 105 Q76 89 79 66 Q101 67 108 94 M138 105 Q164 89 161 66 Q139 67 132 94" fill="#d6b56e" stroke="#947749" stroke-width="2"/>
    <path d="M120 21 Q109 32 120 43 Q131 32 120 21 M101 34 Q94 43 105 48 M139 34 Q146 43 135 48" fill="#83a96e"/>
    <circle cx="120" cy="31" r="4" fill="#f3df9e"/>
  {:else}
    <path d="M80 145 Q88 97 120 97 Q152 97 160 145Z" fill="#608b68"/>
    <circle cx="120" cy="74" r="22" fill="#edc49a"/>
    <path d="M97 72 Q95 42 120 41 Q145 42 143 72 Q132 57 120 59 Q108 57 97 72" fill="#6b5545"/>
    <path d="M100 101 L120 90 L140 101 L148 145 H92Z" fill="#e7d8a6"/>
    <path d="M104 108 Q120 120 136 108" stroke="#b48b59" stroke-width="3" fill="none"/>
    <path d="M101 48 Q91 28 108 25 Q116 36 101 48 M120 43 Q105 20 120 13 Q135 20 120 43 M139 48 Q124 28 141 25 Q149 36 139 48" fill="#e4bd67"/>
    <circle cx="120" cy="32" r="6" fill="#8baa70"/>
    <path d="M70 130 Q54 115 64 101 Q80 107 70 130 M170 130 Q186 115 176 101 Q160 107 170 130" fill="#91b47b"/>
  {/if}
  <path d="M20 155 Q40 142 57 155 M183 155 Q200 142 220 155" fill="none" stroke="#a9bd82" stroke-width="2" stroke-linecap="round"/>
</svg>

<style>
  svg { display:block; width:100%; height:auto; overflow:visible; }
  svg.compact { max-height:72px; }
</style>