-- Starting list of laboratory services. Edit them later on the Services page (admin).
-- The last number is the capacity: how many people or units can use it in the same hour.
insert into public.services (id, category, code, name, description, sort_order, capacity) values
  ('bsla',      'lab',      'BSLA',  'Brine Shrimp Lethality Assay',        'General toxicity screen using Artemia salina nauplii. LC50 report in about 3 working days.', 1, 1),
  ('disc',      'lab',      'DISC',  'Antimicrobial Assay (Disc Diffusion)', 'Zone of inhibition against standard bacterial and fungal strains. Results in about 3 working days.', 2, 1),
  ('mic',       'lab',      'MIC',   'MIC Determination (Broth Microdilution)', '96-well plate minimum inhibitory concentration. Results in about 5 working days.', 3, 1),
  ('dpph',      'lab',      'DPPH',  'DPPH Antioxidant Assay',              'Radical scavenging activity with IC50. Results in about 2 working days.', 4, 1),
  ('mtt',       'lab',      'MTT',   'MTT Cytotoxicity Assay',              'Cell viability on available cell lines. Book a consultation first; results in about 7 working days.', 5, 1),
  ('phyto',     'lab',      'PHYTO', 'Phytochemical Screening',             'Qualitative tests for alkaloids, flavonoids, saponins, tannins and others. Results in about 3 working days.', 6, 1),
  ('dropoff',   'lab',      'DROP',  'Sample Drop-off',                     'Submit samples with the chain-of-custody form.', 7, 1),
  ('protocol',  'consult',  'PROT',  'Protocol / Method Consultation',      'Plan your assay design, concentrations and controls with lab staff.', 1, 1),
  ('results',   'consult',  'RSLT',  'Results Interpretation',              'Go over released results, LC50 / IC50 values and statistics.', 2, 1),
  ('thesis',    'consult',  'THES',  'Thesis / Proposal Advising',          'Discuss scope and feasibility of a study using the lab''s services.', 3, 1),
  ('bench',     'research', 'BENCH', 'Bench Work (supervised)',             'Supervised use of a lab bench and basic glassware.', 1, 1),
  ('reader',    'research', 'READ',  'Microplate Reader Session',           'Absorbance readings for 96-well plates. Bring plates prepared and labeled.', 2, 1),
  ('rotavap',   'research', 'ROTA',  'Rotary Evaporator Use',               'Solvent removal for extracts. Bring your own round-bottom flask if possible.', 3, 1),
  ('incubator', 'research', 'INCB',  'Incubator / Biosafety Cabinet',       'Culture work and incubation. Biosafety cabinet use requires prior orientation.', 4, 1),
  ('project',   'research', 'PROJ',  'Research Project Session',            'Scheduled data collection or experiment run for an ongoing project.', 5, 1),
  ('dehydrator','research', 'DEHY',  'Food Dehydrator',                     'Drying of plant samples before extraction. 4 units available; book the number of units you need.', 6, 4)
on conflict (id) do nothing;
