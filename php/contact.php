<?php
declare(strict_types=1);
require __DIR__ . '/lib/mailer.php';

smarthr_guard();

$allowedSizes = ['1-10', '11-50', '51-200', '200+', ''];
$allowedChallenges = ['management-consulting', 'hr-business-partnering', 'change-management',
    'organizational-restructuring', 'recruitment', 'immigration-consultancy', 'other'];

$errors = [];
$f = fn(string $k, int $max) => mb_substr(str_replace(["\r", "\n"], ' ', trim((string) ($_POST[$k] ?? ''))), 0, $max);

$name = $f('name', 100);
$email = $f('email', 200);
$company = $f('company', 150);
$industry = $f('industry', 100);
$size = $f('companySize', 10);
$challenge = $f('challenge', 40);
$message = $f('message', 5000);

if ($name === '') $errors['name'] = 'required';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = 'invalid';
if ($company === '') $errors['company'] = 'required';
if (!in_array($size, $allowedSizes, true)) $errors['companySize'] = 'invalid';
if (!in_array($challenge, $allowedChallenges, true)) $errors['challenge'] = 'invalid';
if ($message === '') $errors['message'] = 'required';

if (($_POST['consent'] ?? '') !== 'yes') $errors['consent'] = 'required';

if ($errors) smarthr_json(400, ['ok' => false, 'errors' => $errors]);

$sent = smarthr_send(
    "[smarthr.com.my] New inquiry from $name ($company)",
    smarthr_body([
        'Name' => $name,
        'Email' => $email,
        'Company' => $company,
        'Industry' => $industry,
        'Company size' => $size,
        'Needs help with' => $challenge,
        'Message' => $message,
        'Consent' => 'Given (privacy policy accepted at ' . gmdate('Y-m-d H:i') . ' UTC)',
    ])
);

$sent ? smarthr_json(200, ['ok' => true]) : smarthr_json(500, ['ok' => false]);
