// Each hue is always paired with a number, letter or pattern for greyscale print.
export const fingers=['#292d36','#244ab0','#a13811','#11654e','#713d90'];
export const stringColours=['#233d9f','#753c94','#9a331a','#176144','#074a67','#3f3428'];
export const pitches=['#213f9e','#283d85','#413793','#723280','#8a2556','#96301d','#903516','#8c490b','#4a5b15','#186143','#126068','#204976'];
export const stringTone=(oneBased:number)=>stringColours[oneBased-1]??'#242424';
export const noteTone=(midi:number)=>pitches[((midi%12)+12)%12];
