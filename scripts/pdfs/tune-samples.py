"""Measure the sustained fundamental of single notes for equal-tempered playback.
The source PCM files are kept intact. Run from the project root with Python and NumPy.
"""
from pathlib import Path
import json
import math
import numpy as np

root = Path('server/press/instruments')
n = 131072
rate = 24000
table = {}
for bank, keys in json.loads((root / 'mapping.json').read_text()).items():
    for midi in keys:
        samples=np.fromfile(root / bank / (str(midi)+'.pcm'),dtype='<i2').astype(float)
        expected = 440 * 2**((midi-69)/12) * n / rate
        offsets=[]
        for start in [900,2200,4000]:
            section=samples[start:start+16800]
            levels=np.abs(np.fft.rfft(section*np.hanning(len(section)),n=n))
            low,high=round(.965*expected),round(1.035*expected)
            peak=np.argmax(levels[low:high])+low
            lo,mid,hi=np.log(np.maximum(1e-12,levels[peak-1:peak+2]))
            delta=0.5*(lo-hi)/(lo-2*mid+hi)
            offsets.append(1200*math.log2((peak+delta)/expected))
        cents=float(np.median(offsets))
        if abs(cents)>40:
            raise ValueError((bank,midi,cents))
        table[bank+'/'+str(midi)] = round(cents,2)
print(len(table),'notes. Maximum deviation before correction',max(abs(c) for c in table.values()))
(root/'cents.json').write_text(json.dumps(table,indent=2)+'\n')
