/**
 * Targeted verification for NEX PAY Gmail Compose functionality
 * using parsed backend-generated complaint letters.
 */
import { parseComplaintLetter, generateGmailComposeUrl } from '../src/utils/emailTemplate.js';
import { getBankById } from '../src/config/banks.js';

let passed = 0;
let total = 0;

function check(cond, msg) {
    total++;
    if (cond) {
        console.log(`  ✓ ${msg}`);
        passed++;
    } else {
        console.error(`  ✗ ${msg}`);
    }
}

console.log('\n--- VERIFYING GMAIL COMPOSE URL GENERATION ---');

const sampleBackendLetter = `Subject: Complaint about a failed payment and delayed reversal (UPI payment to a person)

To,
The Nodal Officer / Customer Care
State Bank of India

Transaction reference ID: 123456789012
Amount debited: Rs 4500
Transaction type: UPI payment to a person

Timeline
- Transaction date: 20 Nov 2026
- RBI reversal deadline: 21 Nov 2026
- Status checked on: 23 Nov 2026
- Days past deadline: 2

The payment failed, but the amount was debited from my account and has not been reversed.

I request you to:
1. Reverse the debited amount of Rs 4500 immediately.
2. Pay compensation of Rs 200 for the delay, at Rs 100 per day beyond the deadline, as per RBI circular DPSS.CO.PD No.629/02.01.014/2019-20.
3. Send me the complaint reference number.

Name: Aarav Patel
Mobile: 9876543210
`;

const { subject, body, fullLetter } = parseComplaintLetter(sampleBackendLetter);
const sbi = getBankById('sbi');
const gmailUrl = generateGmailComposeUrl(sbi.email.primary, subject, body, sbi.email.escalation);

const parsed = new URL(gmailUrl);

check(subject === 'Complaint about a failed payment and delayed reversal (UPI payment to a person)', 'Subject extracted cleanly from backend letter');
check(body.startsWith('To,\nThe Nodal Officer / Customer Care'), 'Body begins cleanly after Subject header');
check(fullLetter === sampleBackendLetter, 'Full letter preserves exact backend output');
check(parsed.origin === 'https://mail.google.com', 'Origin is https://mail.google.com');
check(parsed.pathname === '/mail/', 'Pathname is /mail/');
check(parsed.searchParams.get('view') === 'cm', 'view parameter is cm (compose mode)');
check(parsed.searchParams.get('fs') === '1', 'fs parameter is 1 (full screen/tab compose)');
check(parsed.searchParams.get('to') === 'customercare@sbi.co.in', 'to parameter matches bank primary email');
check(parsed.searchParams.get('cc') === 'nodalofficer@sbi.co.in', 'cc parameter matches bank escalation email');
check(parsed.searchParams.get('su') === subject, 'su parameter matches parsed backend subject');
check(parsed.searchParams.get('body') === body, 'body parameter matches parsed backend complaint letter');
check(gmailUrl.includes(encodeURIComponent('123456789012')), 'URL contains encoded UTR');
check(gmailUrl.includes(encodeURIComponent('DPSS.CO.PD No.629/02.01.014/2019-20')), 'URL contains encoded RBI circular reference');

const hdfc = getBankById('hdfc');
const hdfcUrl = generateGmailComposeUrl(hdfc.email.primary, subject, body, hdfc.email.escalation);
check(hdfcUrl.includes('to=support%40hdfcbank.com'), 'HDFC recipient email encoded properly');
check(hdfcUrl.includes('cc=grievance.redressal%40hdfcbank.com'), 'HDFC CC email encoded properly');

const icici = getBankById('icici');
const iciciUrl = generateGmailComposeUrl(icici.email.primary, subject, body, icici.email.escalation);
check(iciciUrl.includes('to=customer.care%40icicibank.com'), 'ICICI recipient email encoded properly');
check(iciciUrl.includes('cc=headservicequality%40icicibank.com'), 'ICICI CC email encoded properly');

console.log(`\nResults: ${passed}/${total} checks passed.\n`);

if (passed === total) {
    process.exit(0);
} else {
    process.exit(1);
}