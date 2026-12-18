import React from 'react';

const STYLES: Record<string, string> = {
  Pending: 'bg-[#FBF2E1] text-[#9C6214] border-[#EED7A9]',
  Preparing: 'bg-[#FAECE6] text-[#A63F20] border-[#ECC7B8]',
  Served: 'bg-[#E9EEF4] text-[#355374] border-[#C9D6E4]',
  Completed: 'bg-[#E8F1EB] text-[#275E3F] border-[#C4DEC9]',
  Paid: 'bg-[#E8F1EB] text-[#275E3F] border-[#C4DEC9]',
  Available: 'bg-[#E8F1EB] text-[#275E3F] border-[#C4DEC9]',
  Confirmed: 'bg-[#E9EEF4] text-[#355374] border-[#C9D6E4]',
  Seated: 'bg-[#FBF2E1] text-[#9C6214] border-[#EED7A9]',
  Occupied: 'bg-[#FAECE6] text-[#A63F20] border-[#ECC7B8]',
  Reserved: 'bg-[#FBF2E1] text-[#9C6214] border-[#EED7A9]',
  Maintenance: 'bg-[#EFE9DC] text-[#695F53] border-[#D8CEBC]',
  Cancelled: 'bg-[#FAE9E7] text-[#982F28] border-[#E7C2BE]',
  Refunded: 'bg-[#FAE9E7] text-[#982F28] border-[#E7C2BE]',
  Failed: 'bg-[#FAE9E7] text-[#982F28] border-[#E7C2BE]',
  Unavailable: 'bg-[#EFE9DC] text-[#695F53] border-[#D8CEBC]',
  Unpaid: 'bg-[#FBF2E1] text-[#9C6214] border-[#EED7A9]',
  VIP: 'bg-[#1C1814] text-[#F5EFE4] border-[#1C1814]',
  Gold: 'bg-[#FBF2E1] text-[#8E570E] border-[#E5CA94]',
  Silver: 'bg-[#ECEAE5] text-[#4C4943] border-[#D3CFC6]',
  Regular: 'bg-[#F4EFE6] text-[#695F53] border-[#DFD6C5]',
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STYLES[value] || 'bg-[#EFE9DC] text-[#5C5349] border-[#DFD6C5]';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border whitespace-nowrap ${cls}`}
    >
      {value}
    </span>
  );
};
