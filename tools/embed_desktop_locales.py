"""Embed or check the UTF-8 UI catalogues in the single Desktop ESM."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re

LOCALES = ('en', 'fr', 'de', 'it', 'es', 'zh-Hans', 'ja', 'ru')
START = '// BEGIN GENERATED UI LOCALES\n'
END = '// END GENERATED UI LOCALES'
KEY = re.compile(r'[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+')
PARAMETER = re.compile(r'\{([a-z][a-zA-Z0-9]*)\}')


def unique_fields(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise ValueError(f'Duplicate catalogue field: {key}')
        fields[key] = value
    return fields


def generated_block(locale_dir):
    bundles = {}
    english_parameters = {}
    for locale in LOCALES:
        data = json.loads((locale_dir / f'{locale}.json').read_text(encoding='utf-8'),
                          object_pairs_hook=unique_fields)
        messages = data.get('messages') if isinstance(data, dict) else None
        if not isinstance(messages, dict) or not messages:
            raise ValueError(f'{locale}: no messages')
        if any(not KEY.fullmatch(key) or not isinstance(text, str) or not text.strip()
               for key, text in messages.items()):
            raise ValueError(f'{locale}: invalid key or empty message')
        if locale != 'en' and messages.keys() != bundles['en'].keys():
            raise ValueError(f'{locale}: messages must match the English catalogue keys')
        for key, text in messages.items():
            if re.search(r'[{}]', PARAMETER.sub('', text)):
                raise ValueError(f'{locale}: {key} has a malformed parameter')
            parameters = Counter(PARAMETER.findall(text))
            if locale == 'en':
                english_parameters[key] = parameters
            elif parameters != english_parameters[key]:
                raise ValueError(f'{locale}: {key} parameters must match English')
        bundles[locale] = messages
    wire = json.dumps(bundles, ensure_ascii=False, sort_keys=True, indent=2)
    return f'const UI_LOCALES = {wire}\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--write', action='store_true')
    mode.add_argument('--print', dest='print_block', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    try:
        block = generated_block(root / 'locales')
        if args.print_block:
            print(block, end='')
            return
        bundle = root / 'desktop' / 'plugin.js'
        source = bundle.read_text(encoding='utf-8')
        if source.count(START) != 1 or source.count(END) != 1:
            raise ValueError('Expected exactly one generated locale region in desktop/plugin.js')
        start = source.index(START) + len(START)
        end = source.index(END)
        if end < start:
            raise ValueError('Generated locale markers are out of order')
        if source[start:end] == block:
            print('Desktop locale region matches all source catalogues')
        elif args.write:
            bundle.write_text(source[:start] + block + source[end:], encoding='utf-8', newline='\n')
            print('Desktop locale region regenerated')
        else:
            raise ValueError('Desktop locale region is stale; run with --write')
    except (ValueError, OSError) as exc:
        parser.exit(1, f'{exc}\n')


if __name__ == '__main__':
    main()

