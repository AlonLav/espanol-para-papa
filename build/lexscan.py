import sys,os,glob,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import contentlib
ctx=contentlib.parse_files(sorted(glob.glob('content/units_*.txt')+glob.glob('content/topics_*.txt')))
contentlib.check_structure(ctx)
contentlib.report(ctx)
