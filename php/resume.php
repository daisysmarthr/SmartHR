<?php
declare(strict_types=1);
require __DIR__ . '/lib/mailer.php';

smarthr_guard();

$errors = [];
$f = fn(string $k, int $max) => mb_substr(str_replace(["\r", "\n"], ' ', trim((string) ($_POST[$k] ?? ''))), 0, $max);

$name = $f('name', 100);
$email = $f('email', 200);
$phone = $f('phone', 30);
$role = $f('role', 150);
$experience = $f('experience', 10);
$message = $f('message', 3000);

if ($name === '') $errors['name'] = 'required';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = 'invalid';
if ($phone === '') $errors['phone'] = 'required';
if ($role === '') $errors['role'] = 'required';
if (!in_array($experience, ['0-2', '3-5', '6-10', '10+', ''], true)) $errors['experience'] = 'invalid';

$file = $_FILES['resume'] ?? null;
$allowedMime = [
    'pdf' => 'application/pdf',
    'doc' => 'application/msword',
    'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
$ext = '';
if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
    $errors['resume'] = 'required';
} elseif ($file['size'] > 5 * 1024 * 1024) {
    $errors['resume'] = 'too large';
} else {
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    if (!isset($allowedMime[$ext]) || $mime !== $allowedMime[$ext]) $errors['resume'] = 'invalid type';
}

if (($_POST['consent'] ?? '') !== 'yes') $errors['consent'] = 'required';

if ($errors) smarthr_json(400, ['ok' => false, 'errors' => $errors]);

$slug = preg_replace('/[^a-z0-9]+/', '-', strtolower($name)) ?: 'candidate';

$sent = smarthr_send(
    "[smarthr.com.my] Resume — $name ($role)",
    smarthr_body([
        'Name' => $name,
        'Email' => $email,
        'Phone' => $phone,
        'Role sought' => $role,
        'Experience' => $experience,
        'Message' => $message,
        'Consent' => 'Given (privacy policy accepted at ' . gmdate('Y-m-d H:i') . ' UTC)',
    ]),
    ['tmp' => $file['tmp_name'], 'name' => "resume-$slug.$ext"]
);

$sent ? smarthr_json(200, ['ok' => true]) : smarthr_json(500, ['ok' => false]);
