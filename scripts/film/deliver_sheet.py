import subprocess, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
p = subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',src],capture_output=True,text=True).stdout.strip().split(',')
w,h = int(p[0]), int(p[1])
want = list(range(0, 960, 60)) + [149,150,389,390,420,569,570,779,780,959]
pr = subprocess.Popen(['ffmpeg','-v','error','-i',src,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
got = {}
for i in range(960):
    b = pr.stdout.read(w*h*3)
    if i in want: got[i] = Image.frombytes('RGB',(w,h),b)
tw = 480; th = round(h*tw/w); lab = 22
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 14) if __import__('os').path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf') else ImageFont.load_default()
cuts = [(0,'0.00s first frame'),(149,'2.48s before punch in'),(150,'2.50s punch in'),(389,'6.48s end of drag'),(390,'6.50s cut: winter dusk'),(420,'7.00s star click'),(569,'9.48s before pull back'),(570,'9.50s pull back'),(779,'12.98s before cut'),(780,'13.00s cut: browser'),(959,'15.98s last frame (loops to 0)')]
rows1 = 4; rows2 = (len(cuts)+3)//4
S = Image.new('RGB',(4*tw+50, 60+rows1*(th+lab)+40+rows2*(th+lab)+10),(16,16,18)); D = ImageDraw.Draw(S)
D.text((10,10), f'{src.split("/")[-1]}   1 frame a second', fill=(235,235,235), font=F)
for k,f in enumerate(range(0,960,60)):
    x,y = 10+(k%4)*(tw+10), 40+(k//4)*(th+lab)
    D.text((x,y),f'{f/60:.0f}s',fill=(200,200,200),font=F); S.paste(got[f].resize((tw,th),Image.LANCZOS),(x,y+lab-4))
y0 = 40+rows1*(th+lab)+10
D.text((10,y0),'Cut points and the loop',fill=(235,235,235),font=F)
for k,(f,t) in enumerate(cuts):
    x,y = 10+(k%4)*(tw+10), y0+28+(k//4)*(th+lab)
    D.text((x,y),f'frame {f}  {t}',fill=(200,200,200),font=F); S.paste(got[f].resize((tw,th),Image.LANCZOS),(x,y+lab-4))
S.save(out, quality=90)
