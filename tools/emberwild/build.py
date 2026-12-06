s=open('game.src.html').read()
s=s.replace('/*THREE*/', open('three.min.js').read())
open('game.html','w').write(s)
print(len(s))
