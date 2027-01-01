export type Say = (en: string, am: string) => string;
export type StaffStatus = 'NEW' | 'CHECK' | 'EXISTS' | 'INVALID';
export interface StaffNote { code: string; params?: Record<string, string> }

export const statusName = (status: StaffStatus, say: Say) => ({
  NEW: say('New', 'አዲስ'),
  CHECK: say('Please check', 'ያረጋግጡ'),
  INVALID: say('Cannot be added', 'ሊገባ አይችልም'),
  EXISTS: say('Already in the system', 'አስቀድሞ በሲስተሙ አለ'),
}[status]);

const amountName = (column: string, say: Say) => ({
  basic: say('basic salary', 'መሠረታዊ ደመወዝ'),
  responsibility: say('responsibility allowance', 'የኃላፊነት አበል'),
  telephone: say('telephone allowance', 'የስልክ አበል'),
  taxable: say('taxed transport', 'ግብር የሚከፈልበት ትራንስፖርት'),
  nonTaxable: say('transport without tax', 'ግብር የማይከፈልበት ትራንስፖርት'),
  transport: say('transport', 'ትራንስፖርት'),
}[column] ?? column);

/** What a remark of the server means, in the words of the person reading it. */
export function noteText({ code, params: p = {} }: StaffNote, say: Say): string {
  switch (code) {
    // Cannot be added
    case 'NO_NAME': return say('The name is missing.', 'ስም የለም።');
    case 'SHORT_NAME': return say('Write at least the name and the father’s name.', 'ቢያንስ ስም እና የአባት ስም ይጻፉ።');
    case 'BAD_CODE': return say(`The code “${p.value}” cannot be used. Write it like VS-040, or leave it empty.`, `“${p.value}” ኮድ ሊሆን አይችልም። እንደ VS-040 ይጻፉ ወይም ባዶ ይተዉት።`);
    case 'CODE_TWICE': return say(`The same code is also on row ${p.rows}.`, `ተመሳሳይ ኮድ ረድፍ ${p.rows} ላይም አለ።`);
    case 'CODE_USED': return say(`This code already belongs to ${p.name} (${p.code}).`, `ይህ ኮድ የ${p.name} (${p.code}) ነው።`);
    case 'ROW_TWICE': return say(`The same person is already on row ${p.row}.`, `ይህ ሰው ረድፍ ${p.row} ላይ አስቀድሞ አለ።`);
    case 'BAD_AMOUNT': return say(`“${p.value}” is not an amount (${amountName(p.column, say)}).`, `“${p.value}” የገንዘብ መጠን አይደለም (${amountName(p.column, say)})።`);
    case 'NO_BASIC': return say('There are allowances but no basic salary.', 'አበል አለ፣ መሠረታዊ ደመወዝ ግን የለም።');
    case 'BAD_PENSION': return say(`Pension must be yes or no, not “${p.value}”.`, `ጡረታ አዎ ወይም አይ መሆን አለበት፤ “${p.value}” አይሆንም።`);
    case 'BAD_DATE': return say(`“${p.value}” is not a usable start date.`, `“${p.value}” ትክክለኛ የመጀመሪያ ቀን አይደለም።`);
    case 'NO_START': return say('There is a salary but no start date.', 'ደመወዝ አለ፣ የተቀጠረበት ቀን ግን የለም።');
    case 'TRANSPORT_KIND': return say('Say above whether the transport money is taxed.', 'የትራንስፖርት ገንዘቡ ግብር ይከፈልበት እንደሆነ ከላይ ይምረጡ።');
    case 'UNKNOWN_BANK': return say(`The bank “${p.bank}” is not known.`, `“${p.bank}” የሚባል ባንክ አይታወቅም።`);
    case 'NO_BANK': return say('There is an account number but no bank.', 'የሂሳብ ቁጥር አለ፣ ባንኩ ግን አልተገለጸም።');
    case 'BAD_ACCOUNT': return say(`An account number has ${p.min} to ${p.max} digits and nothing else.`, `የሂሳብ ቁጥር ከ${p.min} እስከ ${p.max} አሃዞች ብቻ ነው።`);
    case 'NUMBER_CUT': return say('Excel cut the account number. Make the column Text and type it again.', 'ኤክሴል የሂሳብ ቁጥሩን ቆርጦታል። ዓምዱን Text አድርገው እንደገና ይጻፉ።');
    case 'ACCOUNT_TWICE': return say(`The same account is also on row ${p.rows}.`, `ተመሳሳይ ሂሳብ ረድፍ ${p.rows} ላይም አለ።`);
    case 'ACCOUNT_OWNED': return say(`This account already belongs to ${p.code}.`, `ይህ ሂሳብ አስቀድሞ የ${p.code} ነው።`);
    // Already here
    case 'EXISTS': {
      const guard = p.category === 'GUARD', left = p.status === 'TERMINATED';
      return say(`${p.code}, ${p.name}${guard ? ', a guard' : ''}${left ? ', who left' : ''}. Nothing is changed.`, `${p.code}፣ ${p.name}${guard ? '፣ ጠባቂ' : ''}${left ? '፣ ሥራ የለቀቀ' : ''}። ምንም አይቀየርም።`);
    }
    // A person must look at it
    case 'ONLY_NAME': return say('This row has only a name. Is it a person?', 'ይህ ረድፍ ስም ብቻ አለው። ሰው ነው?');
    case 'SAME_NAME': return say(`The same name as ${p.code} (${p.name}). Add only if it is another person.`, `ከ${p.code} (${p.name}) ጋር ተመሳሳይ ስም። ሌላ ሰው ከሆነ ብቻ ያስገቡ።`);
    case 'SAME_PHONE': return say(`${p.code} (${p.name}) has the same phone number.`, `${p.code} (${p.name}) ተመሳሳይ ስልክ ቁጥር አላቸው።`);
    case 'PHONE_TWICE': return say(`The same phone number is also on row ${p.rows}.`, `ተመሳሳይ ስልክ ቁጥር ረድፍ ${p.rows} ላይም አለ።`);
    case 'SAME_EMAIL': return say(`${p.code} (${p.name}) has the same email.`, `${p.code} (${p.name}) ተመሳሳይ ኢሜይል አላቸው።`);
    case 'PHONE': return say(`“${p.value}” does not look like a mobile number.`, `“${p.value}” የሞባይል ቁጥር አይመስልም።`);
    case 'EMAIL': return say(`The email “${p.value}” is left out: it is not complete.`, `ኢሜይል “${p.value}” አይገባም፤ የተሟላ አይደለም።`);
    case 'GENDER': return say(`The gender “${p.value}” is left out: it was not understood.`, `ፆታ “${p.value}” አይገባም፤ አልታወቀም።`);
    case 'BIRTH': return say(`The birth date or age “${p.value}” is left out: it cannot be right.`, `የትውልድ ቀን ወይም ዕድሜ “${p.value}” አይገባም፤ ትክክል ሊሆን አይችልም።`);
    case 'NO_SALARY': return say('No salary: no contract is made and payroll will not pay this person.', 'ደመወዝ የለም፤ ውል አይፈጠርም፣ ደመወዝም አይከፈልም።');
    case 'FUTURE_START': return say('The start date is still to come.', 'የተቀጠረበት ቀን ገና አልደረሰም።');
    case 'DATE_TURNED': return say('Excel had swapped the day and the month. Is the date right now?', 'ኤክሴል ቀኑን እና ወሩን አቀያይሮት ነበር። ቀኑ አሁን ትክክል ነው?');
    case 'DATE_UNSURE': return say('Excel may have swapped the day and the month. Is this date right?', 'ኤክሴል ቀኑን እና ወሩን አቀያይሮ ሊሆን ይችላል። ይህ ቀን ትክክል ነው?');
    case 'STORED_AS_NUMBER': return say('Excel saved the account as a number, so a zero in front may be missing.', 'ኤክሴል ሂሳቡን እንደ ቁጥር ስላስቀመጠው ከፊት ያለ ዜሮ ጠፍቶ ሊሆን ይችላል።');
    case 'GUARANTOR_PHONE': return say('The guarantor’s phone number is missing or unusual.', 'የዋሱ ስልክ ቁጥር የለም ወይም የተለመደ አይደለም።');
    default: return code;
  }
}
