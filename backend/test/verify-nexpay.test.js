/**
 * Verification test suite for NEX PAY – Bank Complaint Sending Platform
 * Tests bank configurations, backend complaint letter parsing, mailto/gmail/tel/portal links,
 * and RBI regulatory rules.
 */

import { BANKS_CONFIG, getBankById, RBI_REGULATORY_INFO } from '../src/config/banks.js';
import { parseComplaintLetter, generateMailtoUrl, generateGmailComposeUrl } from '../src/utils/emailTemplate.js';

let totalTests = 0;
let passedTests = 0;

function assert(condition, testName) {
    totalTests++;
    if (condition) {
        console.log(`  ✓ PASS: ${testName}`);
        passedTests++;
    } else {
        console.error(`  ✗ FAIL: ${testName}`);
    }
}

console.log('\n======================================================');
console.log('--- NEX PAY: AUTOMATED VERIFICATION TEST SUITE ---');
console.log('======================================================\n');

// 1. BANK CONFIGURATION TESTS
console.log('1. Bank Configuration Tests:');
assert(BANKS_CONFIG.length === 3, 'Exactly 3 initial banks supported (SBI, HDFC, ICICI)');

const bankIds = ['sbi', 'hdfc', 'icici'];
bankIds.forEach((id) => {
    const bank = getBankById(id);
    assert(bank && bank.id === id, `Bank found for ID: ${id} (${bank?.name})`);
    assert(bank.email && bank.email.primary && bank.email.primary.includes('@'), `${bank.shortName}: Has valid primary email (${bank.email.primary})`);
    assert(bank.email.isVerified === true, `${bank.shortName}: Email verified against official portal`);
    assert(bank.email.verifiedSource.length > 5, `${bank.shortName}: Email verification source specified`);

    assert(bank.helpline && bank.helpline.dialNumber && bank.helpline.dialNumber.startsWith('1800'), `${bank.shortName}: Helpline toll-free number verified (${bank.helpline.dialNumber})`);
    assert(bank.helpline.workingHours && bank.helpline.workingHours.includes('24'), `${bank.shortName}: Working hours verified (${bank.helpline.workingHours})`);
    assert(bank.helpline.isVerified === true, `${bank.shortName}: Helpline marked verified`);

    assert(bank.portal && bank.portal.url.startsWith('https://'), `${bank.shortName}: Portal URL is secure HTTPS (${bank.portal.url})`);
    assert(bank.portal.checklist && bank.portal.checklist.length >= 3, `${bank.shortName}: Checklist has required reminders for user`);
});

// 2. BACKEND COMPLAINT PARSING & EMAIL LINK TESTS FOR ALL 3 BANKS
console.log('\n2. Complaint Letter Parsing & Email Link Tests:');
bankIds.forEach((id) => {
    const bank = getBankById(id);
    const backendLetter = `Subject: Complaint about a failed payment and delayed reversal (UPI payment to a person)

To,
The Nodal Officer / Customer Care
${bank.name}

Transaction reference ID: 432890123456
Amount debited: Rs 3500
Transaction type: UPI payment to a person

Timeline
- Transaction date: 16 Nov 2026
- RBI reversal deadline: 17 Nov 2026
- Status checked on: 19 Nov 2026
- Days past deadline: 2

The payment failed, but the amount was debited from my account and has not been reversed.

I request you to:
1. Reverse the debited amount of Rs 3500 immediately.
2. Pay compensation of Rs 200 for the delay, at Rs 100 per day beyond the deadline, as per RBI circular DPSS.CO.PD No.629/02.01.014/2019-20.
3. Send me the complaint reference number.

Name: Rahul Sharma
Mobile: 9876543210
`;

    const { subject, body } = parseComplaintLetter(backendLetter);
    const mailtoUrl = generateMailtoUrl(bank.email.primary, subject, body, bank.email.escalation);
    const gmailUrl = generateGmailComposeUrl(bank.email.primary, subject, body, bank.email.escalation);

    assert(subject.includes('Complaint about a failed payment and delayed reversal'), `${bank.shortName}: Subject extracted from backend letter`);
    assert(body.includes(bank.name), `${bank.shortName}: Email body addresses ${bank.name}`);
    assert(body.includes('432890123456'), `${bank.shortName}: Email body contains UTR 432890123456`);
    assert(body.includes('Rs 3500'), `${bank.shortName}: Email body contains Debited Amount`);
    assert(body.includes('Rs 200'), `${bank.shortName}: Email body contains Delay Compensation Amount`);
    assert(body.includes('DPSS.CO.PD No.629/02.01.014/2019-20'), `${bank.shortName}: Email body cites RBI Circular`);

    assert(mailtoUrl.startsWith(`mailto:${bank.email.primary}`), `${bank.shortName}: Mailto link addresses correct bank recipient`);
    assert(gmailUrl.startsWith('https://mail.google.com/mail/?'), `${bank.shortName}: Gmail compose URL begins with correct origin`);
    assert(gmailUrl.includes('view=cm') && gmailUrl.includes('fs=1'), `${bank.shortName}: Gmail compose URL has view=cm & fs=1 parameters`);
    assert(gmailUrl.includes(`to=${encodeURIComponent(bank.email.primary)}`), `${bank.shortName}: Gmail compose URL populates recipient bank email`);
    assert(gmailUrl.includes(`su=${encodeURIComponent(subject)}`), `${bank.shortName}: Gmail compose URL populates encoded subject`);
    assert(gmailUrl.includes(`body=${encodeURIComponent(body)}`), `${bank.shortName}: Gmail compose URL populates encoded complaint body`);
    if (bank.email.escalation) {
        assert(gmailUrl.includes(`cc=${encodeURIComponent(bank.email.escalation)}`), `${bank.shortName}: Gmail compose URL populates encoded CC address`);
    }
});

// 3. EMPTY LETTER HANDLING
console.log('\n3. Empty Letter Handling:');
const emptyParsed = parseComplaintLetter('');
assert(emptyParsed.subject === '' && emptyParsed.body === '' && emptyParsed.fullLetter === '', 'Empty complaint string safely returns empty fields');

// 4. HELPLINE TEL: LINK & WORKING HOURS VERIFICATION
console.log('\n4. Helpline & Dialler Link Tests:');
bankIds.forEach((id) => {
    const bank = getBankById(id);
    const telLink = `tel:${bank.helpline.dialNumber}`;
    assert(telLink.startsWith('tel:1800'), `${bank.shortName}: tel: link generated properly (${telLink})`);
    assert(bank.helpline.workingHours.length > 0, `${bank.shortName}: Verified working hours present`);
});

// 5. OFFICIAL COMPLAINT WEBSITE PORTAL TESTS
console.log('\n5. Official Bank Portal Tests:');
bankIds.forEach((id) => {
    const bank = getBankById(id);
    assert(bank.portal.url.startsWith('https://'), `${bank.shortName}: Portal uses secure HTTPS protocol`);
    assert(bank.portal.displayUrl.length > 5, `${bank.shortName}: Portal display URL is clean`);
    assert(bank.portal.checklist.length > 0, `${bank.shortName}: Portal checklist items populated`);
});

// 6. RBI COMPENSATION RATE LOGIC
console.log('\n6. RBI Compensation Regulatory Rules:');
assert(RBI_REGULATORY_INFO.compensationRatePerDay === 100, 'Compensation rate is ₹100 per day under RBI guidelines');
assert(RBI_REGULATORY_INFO.upiTat.includes('T + 1'), 'UPI TAT is T + 1 day');

console.log('\n======================================================');
console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
console.log('======================================================\n');

if (totalTests === passedTests) {
    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY!\n');
    process.exit(0);
} else {
    console.error('❌ SOME TESTS FAILED.\n');
    process.exit(1);
}