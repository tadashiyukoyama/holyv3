ALTER TABLE `chat_sessions`
	ADD COLUMN `status` enum('open','needs_human','resolved') NOT NULL DEFAULT 'open',
	ADD COLUMN `lastAlertType` varchar(64),
	ADD COLUMN `lastAlertAt` timestamp;
