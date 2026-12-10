-- ============================================================================
-- Migration: Replace existing players with official 84-player CSV roster
-- Preserves exact sr_no (5..89) as assigned_number and MPL4-00XX registration_id
-- Run this entire script in Supabase Dashboard -> SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Allow optional fields for organizer-imported roster rows
--    (Online self-registrations via register_player() still require all fields.)
ALTER TABLE public.players
  ALTER COLUMN mobile_number DROP NOT NULL,
  ALTER COLUMN age DROP NOT NULL;

ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_age_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_age_check
  CHECK (age IS NULL OR (age >= 8 AND age <= 75));

ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_batting_style_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_batting_style_check
  CHECK (batting_style IN ('Right Handed', 'Left Handed', 'Not Specified'));

ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_bowling_style_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_bowling_style_check
  CHECK (
    bowling_style IN (
      'Right Arm Fast',
      'Left Arm Fast',
      'Right Arm Medium',
      'Left Arm Medium',
      'Right Arm Spin',
      'Left Arm Spin',
      'Doesn''t Bowl',
      'Not Specified'
    )
  );

-- Ensure assigned_number column & unique index exist
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS assigned_number INTEGER NULL;

ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_assigned_number_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_assigned_number_check
  CHECK (assigned_number IS NULL OR assigned_number > 0);

CREATE UNIQUE INDEX IF NOT EXISTS players_assigned_number_unique_idx
  ON public.players (assigned_number)
  WHERE assigned_number IS NOT NULL;

-- 2. Delete previous player records
DELETE FROM public.players;

-- 3. Insert new 84-player roster preserving exact sr_no as assigned_number
--    Note: 3 shared-number pairs in the CSV are suffixed with ' (2)' on the second entry
--    so the UNIQUE constraint on mobile_number stays intact while keeping the real phone visible.
INSERT INTO public.players (
  registration_id,
  assigned_number,
  full_name,
  mobile_number,
  age,
  playing_role,
  batting_style,
  bowling_style,
  photo_url,
  registration_status
)
VALUES
  ('MPL4-0005', 5, 'Shaid (dilli)', '8310397919', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0006', 6, 'Zuber (kulli)', '8088150371', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0007', 7, 'Khalil (bed)', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0008', 8, 'Nadeem', '9900595297', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0009', 9, 'Farhan raza', '9886918109', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0010', 10, 'Suhil', '9591325677', NULL, 'Bowler', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0011', 11, 'Yakhub', '9740991908', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0012', 12, 'Abbas', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0013', 13, 'Md zaid', '9110430673', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0014', 14, 'Azger (penter)', '7353504205', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0015', 15, 'Rahil (b)', '7349298149', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0016', 16, 'Shakeel', '8867628808', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0017', 17, 'Nayaz', '8904436055', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0018', 18, 'Addu', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0020', 20, 'Aman', '7349296672', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0021', 21, 'Nadu (bed)', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0022', 22, 'Jameel', '9900305404', NULL, 'All-Rounder', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0023', 23, 'Sidi', '9740521305', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0024', 24, 'Nausif', '9740521305 (2)', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0025', 25, 'Imran', '8147930070', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0026', 26, 'Khalil', '8496988598', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0027', 27, 'Parviz', '9741698781', NULL, 'All-Rounder', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0028', 28, 'Haneef', '945659213', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0029', 29, 'Tabrez', '9740834916', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0030', 30, 'Mushahid raza', '8861827133', NULL, 'All-Rounder', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0031', 31, 'Sallu (g)', '7259146872', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0032', 32, 'Sallu (k)', '9148683800', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0033', 33, 'Burhan', '8088798699', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0034', 34, 'Anser', '9972835524', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0035', 35, 'Hasen', '9731168530', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0036', 36, 'Bilal', '9900500618', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0037', 37, 'Fairoz', '9964646267', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0038', 38, 'Nizam', '7975880247', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0039', 39, 'Waseem', '8431216079', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0040', 40, 'Rahil', '7483257063', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0041', 41, 'Shams tabrez', '7483257063 (2)', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0042', 42, 'Sakhib', '8747904453', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0043', 43, 'Shabaz', '8088447872', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0044', 44, 'Jamal raza', '8310397917', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0045', 45, 'Nayaz', '9886336349', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0046', 46, 'Paravaz', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0047', 47, 'Naseer', '9008196861', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0048', 48, 'Azer', '8762637175', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0049', 49, 'Afnan', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0050', 50, 'Shabudin', '9686779656', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0051', 51, 'Suhil', '8861847373', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0052', 52, 'Faiz', '9353748376', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0053', 53, 'Naveed', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0054', 54, 'Khalnder', '6361412541', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0055', 55, 'Shiraz', '63646148199', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0056', 56, 'Md tanveer', '789495921', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0057', 57, 'Sabeer', '97411736667', NULL, 'Bowler', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0058', 58, 'Saif', '8197443091', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0059', 59, 'Iffu', '9448504576', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0060', 60, 'Anis', '9686777341', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0061', 61, 'Musrath pasha', '9483825786', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0062', 62, 'Imran', '9008878634', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0063', 63, 'Rayes', '9741313104', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0064', 64, 'Rahil a k', '7022874852', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0065', 65, 'Afreed (bng)', '9741313104 (2)', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0066', 66, 'Arsha (papa)', '7019522434', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0067', 67, 'Hidayath', '8123070580', NULL, 'All-Rounder', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0068', 68, 'Nadeem (chinu)', '9036117651', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0069', 69, 'Imran (pape)', '8861540510', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0070', 70, 'Akber razvi', '9741176648', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0071', 71, 'Anis ani', '8748843782', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0072', 72, 'Md kaif', '974261567', NULL, 'Bowler', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0073', 73, 'Md zuber', '9108974717', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0074', 74, 'S faiz', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0075', 75, 'Sadakhath s/o sidi', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0076', 76, 'Wakhaf', NULL, NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0077', 77, 'Irfan raza', NULL, NULL, 'Bowler', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0078', 78, 'Ayan', '8861207663', NULL, 'Bowler', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0079', 79, 'Asikh (bacha)', '8296345031', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0080', 80, 'Javid', '9740173928', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0081', 81, 'Ashraf', '7259343730', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0082', 82, 'Zahir', '8746871990', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0083', 83, 'Khalil', '9901890522', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0084', 84, 'Avez (m)', '7337698761', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0085', 85, 'Chanda', '7676896132', NULL, 'All-Rounder', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0086', 86, 'Arshad', '9108966447', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0087', 87, 'Asif', '9611505963', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0088', 88, 'Tufel', '9611489658', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved'),
  ('MPL4-0089', 89, 'Akhib', '9686283893', NULL, 'Batsman', 'Not Specified', 'Not Specified', '', 'Approved');

-- 4. Advance sequence past 89 so future online registrations start at MPL4-0090
SELECT setval('public.player_reg_seq', 89, true);

COMMIT;
