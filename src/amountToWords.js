// Simple Indian currency converter (rupees only, no paise).
// Covers up to 99,99,99,999
const ones = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
const tens = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];

function twoDigits(n){
  if(n<20) return ones[n];
  const t=Math.floor(n/10), o=n%10;
  return tens[t]+(o?` ${ones[o]}`:"");
}

function threeDigits(n){
  const h=Math.floor(n/100), r=n%100;
  return (h?`${ones[h]} Hundred${r?' ':''}`:'') + (r?twoDigits(r):'');
}

export function rupeesToWords(num){
  num = Math.floor(Number(num)||0);
  if(num===0) return "Zero Rupees Only";

  const crore = Math.floor(num/10000000);
  num%=10000000;
  const lakh = Math.floor(num/100000);
  num%=100000;
  const thousand = Math.floor(num/1000);
  num%=1000;
  const hundred = num;

  let parts=[];
  if(crore) parts.push(`${threeDigits(crore)} Crore`);
  if(lakh) parts.push(`${threeDigits(lakh)} Lakh`);
  if(thousand) parts.push(`${threeDigits(thousand)} Thousand`);
  if(hundred) parts.push(`${threeDigits(hundred)}`);

  return parts.join(' ') + " Rupees Only";
}
