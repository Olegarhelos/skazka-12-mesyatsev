"""Build the phone video from the supplied clip and keep the print original intact."""
import sys, shutil, av
from fractions import Fraction
from pathlib import Path

folder = Path(__file__).resolve().parents[2]/'live'
folder.mkdir(exist_ok=True)
picture, movie = map(Path,sys.argv[1:])
shutil.copyfile(picture,folder/'picture.jpg')
with av.open(str(movie)) as src, av.open(str(folder/'story.mp4'),'w',options={'movflags':'+faststart'}) as dst:
    video=dst.add_stream('libx264', rate=24)
    video.width,video.height,video.pix_fmt=1280,720,'yuv420p'
    video.options={'crf':'21','preset':'medium','profile':'main','g':'48',
                   'maxrate':'3500k','bufsize':'7000k','threads':'4'}
    audio=dst.add_stream_from_template(src.streams.audio[0])
    i=0
    for packet in src.demux():
        if packet.stream.type=='audio':
            if packet.dts is not None:
                packet.stream=audio
                dst.mux(packet)
            continue
        for frame in packet.decode():
            if i==0:
                # Web preview from the video. The printed JPEG is the actual tracking target.
                frame.to_image(width=960,height=540).save(folder/'preview.jpg',quality=90)
            frame=frame.reformat(1280,720,format='yuv420p')
            frame.pts=i
            frame.time_base=Fraction(1,24)
            i+=1
            dst.mux(video.encode(frame))
    dst.mux(video.encode(None))
assert i==192
with av.open(str(folder/'story.mp4')) as f:
    assert f.streams.video[0].frames==i and f.streams.audio[0].frames>0
    print(f.duration/av.time_base,list(f.streams))
