"""Puzzle-by-puzzle comparison: compare_submissions.py old.csv new.csv

An entry should never be worse than an earlier one for any n.
"""
import csv,sys,math
from collections import defaultdict
def load(f):
    d=defaultdict(list)
    for r in csv.DictReader(open(f)): d[int(r['n'])].append((float(r['x']),float(r['y']),float(r['angle'])))
    return d
def side(P):
    a=[];b=[];c=[];e=[]
    for x,y,t in P:
        t=math.radians(t);h=.5*(abs(math.cos(t))+abs(math.sin(t)))
        a.append(x-h);b.append(x+h);c.append(y-h);e.append(y+h)
    return max(max(b)-min(a),max(e)-min(c))
A,B=load(sys.argv[1]),load(sys.argv[2])
s=[(side(B[n])-side(A[n]),n) for n in range(1,1001)]
print('counts ok',all(len(B[n])==n for n in range(1,1001)),'better',sum(d<-1e-8 for d,_ in s),'worse',sum(d>1e-8 for d,_ in s),max(s))
for d,n in sorted(s)[-5:]: print(n, "old %.8f new %.8f"%(side(A[n]),side(B[n])))
