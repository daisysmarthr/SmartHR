<?php
// Shared: config, spam guards, mail sending. Endpoints stay thin.
declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;

require __DIR__ . '/PHPMailer/PHPMailer.php';
require __DIR__ . '/PHPMailer/SMTP.php';
require __DIR__ . '/PHPMailer/Exception.php';

function smarthr_config(): array {
    foreach ([__DIR__ . '/../../../private/config.php', __DIR__ . '/../config.local.php'] as $path) {
        if (file_exists($path)) return require $path;
    }
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'server not configured']);
    exit;
}

function smarthr_json(int $code, array $payload): never {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($payload);
    exit;
}

// Honeypot, time-trap, and IP rate limit. Exits on spam.
function smarthr_guard(): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') smarthr_json(405, ['ok' => false]);
    if (($_POST['website'] ?? '') !== '') smarthr_json(200, ['ok' => true]); // honeypot: pretend success
    $started = (int) ($_POST['startedAt'] ?? 0);
    if ($started === 0 || (microtime(true) * 1000 - $started) < 3000) {
        smarthr_json(400, ['ok' => false, 'error' => 'too fast']);
    }
    $bucket = sys_get_temp_dir() . '/smarthr-rl-' . md5($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $hits = array_filter(
        file_exists($bucket) ? explode("\n", trim((string) file_get_contents($bucket))) : [],
        fn($t) => (int) $t > time() - 3600
    );
    if (count($hits) >= 10) smarthr_json(429, ['ok' => false, 'error' => 'rate limited']);
    $hits[] = (string) time();
    file_put_contents($bucket, implode("\n", $hits));
}

function smarthr_send(string $subject, string $htmlBody, ?array $attachment = null): bool {
    $cfg = smarthr_config();
    if (!empty($cfg['dev_mode'])) {
        $dir = __DIR__ . '/../outbox';
        if (!is_dir($dir)) mkdir($dir);
        $note = $attachment ? "\n[attachment: {$attachment['name']}, " . filesize($attachment['tmp']) . " bytes]" : '';
        file_put_contents($dir . '/' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.html', "<!-- $subject -->\n$htmlBody$note");
        return true;
    }
    $mail = new PHPMailer(true);
    try {
        $mail->isSMTP();
        $mail->Host = $cfg['smtp_host'];
        $mail->SMTPAuth = true;
        $mail->Username = $cfg['smtp_user'];
        $mail->Password = $cfg['smtp_pass'];
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
        $mail->Port = $cfg['smtp_port'];
        $mail->CharSet = 'UTF-8';
        $mail->setFrom($cfg['from'], 'smarthr.com.my website');
        $mail->addAddress($cfg['to']);
        $mail->Subject = $subject;
        $mail->isHTML(true);
        $mail->Body = $htmlBody;
        if ($attachment) $mail->addAttachment($attachment['tmp'], $attachment['name']);
        return $mail->send();
    } catch (Throwable) {
        return false;
    }
}

// Escapes and renders an English-labeled field table for the notification email.
function smarthr_body(array $fields): string {
    $rows = '';
    foreach ($fields as $label => $value) {
        $v = nl2br(htmlspecialchars(trim((string) $value), ENT_QUOTES, 'UTF-8'));
        $rows .= "<tr><td style='padding:6px 12px 6px 0;font-weight:bold;vertical-align:top;white-space:nowrap'>$label</td><td style='padding:6px 0'>$v</td></tr>";
    }
    return "<table style='font-family:Arial,sans-serif;font-size:14px'>$rows</table>";
}
