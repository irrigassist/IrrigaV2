"""Asserts the behaviours that were changed ON PURPOSE (Phase 3c). Run on the output of characterize.py for the
NEW app:  python3 tests/check_changes.py /tmp/current.json
Run on the original's output it fails, which documents what was wrong."""
import json, re, sys
d = json.load(open(sys.argv[1])); fails = []
def check(name, cond, detail=''):
    print(('  ok   ' if cond else '  FAIL ') + name + ('' if cond else '   ' + str(detail)))
    if not cond: fails.append(name)

ids = d['CHANGED: ids of two schemes saved in the same millisecond']
check('two schemes saved in the same millisecond get different ids', len(set(ids['scheme_ids'])) == 2, ids['scheme_ids'])
check('their points get different ids too', len(set(ids['point_ids'])) == 2, ids['point_ids'])
check('scheme ids are random, not clock-based', all(re.fullmatch(r's_[0-9a-f]{20}', i) for i in ids['scheme_ids']), ids['scheme_ids'])
check('point ids are random, not clock-based', all(re.fullmatch(r'p_[0-9a-f]{20}', i) for i in ids['point_ids']), ids['point_ids'])

f = d['CHANGED: delete a custom form']
a, b = f['while_another_statement_uses_it'], f['when_only_this_statement_uses_it']
check('form kept while another saved statement uses it', a['form_still_exists'] and a['editor_still_open'])
check('message says how many other statements use it', '1 other saved statement' in a['toast'], a['toast'])
check('form deleted when only the open statement uses it', b['form_still_exists'] is False, b)
check('that statement switches to the standard form', b['stmt_form_is_kharif'] is True)
check('success message shown and editor closed', b['toast'].startswith('Form deleted') and not b['editor_still_open'], b['toast'])
check('deleted form is no longer offered in the form list', f['form_id'] not in f['form_choices_now'] and 'kharif' in f['form_choices_now'], f['form_choices_now'])

o = d['CHANGED: profile shows the organisation names']
check('home subtitle follows the organisation record', o['home_subtitle'] == 'SA · Header Sub', o['home_subtitle'])
check('profile page shows the organisation division and sub-division', 'Header Div' in o['profile_page'] and 'Header Sub' in o['profile_page'])
check('profile keeps no private copy of division/sub-division', o['profile_has_copy'] == [], o['profile_has_copy'])
s = d['CHANGED: settings storage panel']
check('Settings says where the data is saved', 'Saved in' in s and ('Device database' in s or 'Browser storage' in s), s)
print('\n%d failed' % len(fails) if fails else '\nall changed behaviours verified'); sys.exit(1 if fails else 0)
