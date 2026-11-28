# -*- coding: utf-8 -*-
"""Print the automatic Hebrew transliteration of a Spanish phrase in tr= override format.
Usage: python3 build/translit.py "Visitamos Yad Vashem"
Copy the output into a tr= field and then FIX only the words that are not Spanish."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eslib
for text in sys.argv[1:]:
    ws = eslib.words_info(text)
    print(' '.join('·'.join(('ˈ' if k == w['st'] else '') + s for k, s in enumerate(w['s'])) for w in ws))
