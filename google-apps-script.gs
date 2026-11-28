/**
 * Google Apps Script (v2 — Live Lead Tracking + Full Submissions)
 * for RD Monkhood Master Coach Application
 *
 * HOW TO UPDATE YOUR EXISTING DEPLOYMENT (keeps the exact same URL!):
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Replace all code in Code.gs with this script and Save (Ctrl+S)
 * 3. Click Deploy -> Manage deployments
 * 4. Click the pencil (Edit) icon on your active Web App deployment
 * 5. Under Version, select "New version" -> click Deploy
 *
 * FEATURES:
 * - Captures applicants LIVE as they fill out the form (Status: "Filling Form...")
 * - Updates the SAME row in place as they type more answers (zero duplicates!)
 * - Flips Status from "Filling Form..." to "Submitted" when they click Submit
 * - Automatically adds Status, Progress, and Last Updated (IST) columns
 */

const SHEET_NAME = 'Applications';

const HEADERS = [
  'S.No.',
  'Timestamp (IST)',
  'Full Name',
  'Phone Number',
  'Email',
  'Q1: What Describes you best?',
  'Q2: Why Do You want to Become a Coach?',
  'Q3: Why Do You think You can become a Coach?',
  'Q4: #1 Single Biggest Obstacle',
  'Q5: Monthly Income',
  'Q6: Desired Monthly Income',
  'Q7: Business/Work Description',
  'Q8: Why Now?',
  'Q9: Interest Rate (1-10)',
  'Q10: Why Should We Consider You?',
  'Q11: How Do You Want to Start Coaching Career?',
  'Q12: Phone Call Show-Up Promise',
  'Q13: Willingness to Invest',
  'Q14: Financial Resources',
  'Submission ID',
  'Status',
  'Progress',
  'Last Updated (IST)',
];

const SUBMISSION_ID_COL = 20;
const STATUS_COL = 21;

function styleHeaderRange(range) {
  range.setFontWeight('bold');
  range.setBackground('#111111');
  range.setFontColor('#F59E0B');
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    styleHeaderRange(sheet.getRange(1, 1, 1, HEADERS.length));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < HEADERS.length) {
    // Seamlessly upgrade existing v1 sheets by adding Status, Progress, Last Updated columns
    const currentLastCol = sheet.getLastColumn();
    const missingHeaders = HEADERS.slice(currentLastCol);
    if (missingHeaders.length > 0) {
      const targetRange = sheet.getRange(1, currentLastCol + 1, 1, missingHeaders.length);
      targetRange.setValues([missingHeaders]);
      styleHeaderRange(targetRange);
    }
  }

  return sheet;
}

function styleStatusCell(sheet, rowIndex, statusValue) {
  const cell = sheet.getRange(rowIndex, STATUS_COL);
  cell.setFontWeight('bold');
  if (statusValue === 'Submitted') {
    cell.setBackground('#DCFCE7');
    cell.setFontColor('#166534');
  } else {
    cell.setBackground('#FEF3C7');
    cell.setFontColor('#92400E');
  }
}

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: 'ok',
      version: 2,
      supportsLiveSync: true,
      message: 'Monkhood Master Coach Live Sheet Webhook is active.',
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);
    const sheet = getOrCreateSheet();

    const istTimestamp = Utilities.formatDate(
      new Date(),
      'Asia/Kolkata',
      'dd/MM/yyyy hh:mm:ss a'
    );

    const submissionId = data.submissionId || ('sub_' + Date.now());
    const incomingStatus = data.status === 'Filling Form...' ? 'Filling Form...' : 'Submitted';
    const progress = data.progress || (incomingStatus === 'Submitted' ? '17 / 17' : '');

    // Look for an existing row matching this applicant's submissionId (upsert)
    let existingRowIndex = -1;
    const lastRow = sheet.getLastRow();
    if (submissionId && lastRow > 1) {
      const idColumnValues = sheet
        .getRange(2, SUBMISSION_ID_COL, lastRow - 1, 1)
        .getValues();
      for (let i = 0; i < idColumnValues.length; i++) {
        if (String(idColumnValues[i][0]) === String(submissionId)) {
          existingRowIndex = i + 2;
          break;
        }
      }
    }

    const buildRowValues = (serialNo, createdTimestamp) => [
      serialNo,
      createdTimestamp,
      data.fullName || '',
      data.phone ? "'" + String(data.phone) : '',
      data.email || '',
      data.q1_describes_you || '',
      data.q2_why_become_coach || '',
      data.q3_why_can_become_coach || '',
      data.q4_biggest_obstacle || '',
      data.q5_monthly_income || '',
      data.q6_desired_income || '',
      data.q7_business_description || '',
      data.q8_why_now || '',
      data.q9_interest_rate !== null && data.q9_interest_rate !== undefined
        ? data.q9_interest_rate
        : '',
      data.q10_why_consider_you || '',
      data.q11_start_career_path || '',
      data.q12_phone_call_promise || '',
      data.q13_investment_willingness || '',
      data.q14_financial_resources || '',
      submissionId,
      incomingStatus,
      progress,
      istTimestamp,
    ];

    if (existingRowIndex !== -1) {
      // Never downgrade an already Submitted row back to Filling Form...
      const currentStatus = String(sheet.getRange(existingRowIndex, STATUS_COL).getValue());
      if (currentStatus === 'Submitted' && incomingStatus !== 'Submitted') {
        return ContentService.createTextOutput(
          JSON.stringify({ status: 'already_submitted', row: existingRowIndex })
        ).setMimeType(ContentService.MimeType.JSON);
      }

      const existingSerialNo = sheet.getRange(existingRowIndex, 1).getValue();
      const existingCreatedTs = sheet.getRange(existingRowIndex, 2).getValue();
      const updatedRow = buildRowValues(existingSerialNo, existingCreatedTs || istTimestamp);

      sheet.getRange(existingRowIndex, 1, 1, HEADERS.length).setValues([updatedRow]);
      styleStatusCell(sheet, existingRowIndex, incomingStatus);

      return ContentService.createTextOutput(
        JSON.stringify({
          status: 'updated',
          rowStatus: incomingStatus,
          row: existingRowIndex,
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const nextSerialNumber = lastRow;
    const newRow = buildRowValues(nextSerialNumber, istTimestamp);
    sheet.appendRow(newRow);
    const newRowIndex = sheet.getLastRow();
    styleStatusCell(sheet, newRowIndex, incomingStatus);

    return ContentService.createTextOutput(
      JSON.stringify({
        status: 'created',
        rowStatus: incomingStatus,
        row: newRowIndex,
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ status: 'error', message: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
