"""llama.cpp's converter with one fix.   convert.py <llama.cpp source> <converter arguments...>

multilingual-e5-small is a `BertModel` with an XLM-RoBERTa (SentencePiece) tokenizer. The b10256
converter gives every `BertModel` a WordPiece tokenizer, so a plain conversion loads, runs and
tokenizes wrongly (a community file made that way routed 66% of the test sentences correctly).
The converter already knows how to write the right vocabulary; this points it there.

Only the vocabulary changes. Converting the model as `XLMRobertaModel` instead would also drop its
first position embedding, which this BERT-shaped model needs.
"""

import runpy
import sys
from pathlib import Path

source = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(source / "gguf-py"))
sys.path.insert(0, str(source))

from conversion import bert  # noqa: E402

bert.BertModel.set_vocab = bert.BertModel._xlmroberta_set_vocab

sys.argv = [str(source / "convert_hf_to_gguf.py"), *sys.argv[2:]]
runpy.run_path(sys.argv[0], run_name="__main__")
