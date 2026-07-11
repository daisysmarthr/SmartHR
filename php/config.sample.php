<?php
// Copy to /home/<cpanel-user>/private/config.php (OUTSIDE public_html) and fill in.
return [
    'smtp_host' => 'mail.smarthr.com.my',
    'smtp_port' => 465,
    'smtp_user' => 'daisy@smarthr.com.my', // her real mailbox login
    'smtp_pass' => 'CHANGE-ME',
    'from'      => 'daisy@smarthr.com.my',
    'to'        => 'daisy@smarthr.com.my',
    'dev_mode'  => false, // true = write emails to php/outbox/ instead of sending
];
