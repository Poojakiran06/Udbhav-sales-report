import React, { useMemo, useRef, useState, useEffect } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { collection, getDocs} from "firebase/firestore";
import { db } from "./firebase";

// ========== Amount to words (Indian format) ==========
const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

// const addBill = async () => {
//   try {
//     const docRef = await addDoc(collection(db, "billno"), {
//       billNo: billNo,
//       // date: date,
//       // customerName: customerName,
//       // items: items,
//       // total: total,
//     });
//     console.log("✅ Bill added with ID:", docRef.id);
//   } catch (e) {
//     console.error("❌ Error adding bill:", e);
//   }
// };

export const getBills = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, "billno"));
    const bills = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    console.log("📄 Bills fetched:", bills);
    return bills;
  } catch (error) {
    console.error("❌ Error fetching bills:", error);
  }
};

function twoDigits(n) {
  if (n < 20) return ones[n];
  const t = Math.floor(n / 10), o = n % 10;
  return tens[t] + (o ? ` ${ones[o]}` : "");
}
function threeDigits(n) {
  const h = Math.floor(n / 100), r = n % 100;
  return (h ? `${ones[h]} Hundred${r ? " " : ""}` : "") + (r ? twoDigits(r) : "");
}
function rupeesToWords(num) {
  num = Math.floor(Number(num) || 0);
  if (num === 0) return "Zero Rupees Only";
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = num;
  let parts = [];
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${threeDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${threeDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${threeDigits(hundred)}`);
  return parts.join(" ") + " Rupees Only";
}

// ========== Billing Number Helpers ==========
function incrementBillNo(billNo) {
  const prefix = billNo.match(/^[^0-9]+/);
  const number = billNo.match(/[0-9]+$/);
  if (!number) return billNo;
  const numStr = number[0];
  const nextNum = String(parseInt(numStr, 10) + 1).padStart(numStr.length, "0");
  return (prefix ? prefix[0] : "") + nextNum;
}

export default function App() {
  const [billNo, setBillNo] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");

// addBill();
useEffect(() => {
    getBills();
  }, []);


  const [towards, setTowards] = useState({
    booking: { checked: false, details: "" },
    insurance: { checked: false, details: "" },
    other: { checked: false, details: "" },
    service: { checked: false, details: "" },
  });

  const [payment, setPayment] = useState({
    Cash: false,
    QR: false,
    Cheque: false,
    UPI: false,
    ChequeNumber: "",
    UpiTxnId: "",
  });

  const [amount, setAmount] = useState("");
  const [salesData, setSalesData] = useState([]);
  const [vouchers, setVouchers] = useState([
    { title: "", amount: 0 }
  ]);

  const containerRef = useRef(null);

  const total = useMemo(() => Number(amount || 0), [amount]);
  const amountWords = useMemo(() => rupeesToWords(total), [total]);

  // Load bill number + salesData from localStorage
  useEffect(() => {
    const savedBill = localStorage.getItem("udbhav-billno");
    const savedSales = localStorage.getItem("udbhav-sales");
    if (savedBill) {
      setBillNo(savedBill);
    } else {
      setBillNo("UM001");
      localStorage.setItem("udbhav-billno", "UM001");
    }
    if (savedSales) {
      setSalesData(JSON.parse(savedSales));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("udbhav-sales", JSON.stringify(salesData));
  }, [salesData]);

  const downloadPDF = async () => {
    const input = containerRef.current;
    const canvas = await html2canvas(input, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const imgProps = pdf.getImageProperties(imgData);
    const imgWidth = pageWidth;
    const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

    let position = 0;
    let heightLeft = imgHeight;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    const fileName = `UDBHAV_Bill_${billNo || format(new Date(), "yyyyMMdd_HHmm")}.pdf`;
    pdf.save(fileName);

    // Save bill details into sales report
    setSalesData((prev) => [
      ...prev,
      {
        BillingNo: billNo,
        Date: date,
        CustomerName: customerName,
        Address: address,
        Towards: Object.entries(towards).filter(([k, v]) => v.checked).map(([k]) => k).join(", "),
        Details: Object.entries(towards).filter(([k, v]) => v.checked).map(([k, v]) => v.details).join(" | "),
        Amount: total,
        PaymentMethod: Object.entries(payment).filter(([k, v]) => ["Cash", "QR", "Cheque", "UPI"].includes(k) && v === true).map(([k]) => {
          if (k === "Cheque") return `Cheque (No: ${payment.ChequeNumber || "N/A"})`;
          if (k === "UPI") return `UPI (Txn: ${payment.UpiTxnId || "N/A"})`;
          return k;
        }).join(", "),
        ChequeNumber: payment.Cheque ? payment.ChequeNumber : "",
        UpiTxnId: payment.UPI ? payment.UpiTxnId : "",
      },
    ]);

    // Increment bill number
    const nextBill = incrementBillNo(billNo);
    setBillNo(nextBill);
    localStorage.setItem("udbhav-billno", nextBill);
  };

  const downloadSalesReport = () => {
    if (salesData.length === 0) {
      alert("No sales data recorded yet!");
      return;
    }
    // Prepare voucher table rows
    const voucherRows = [
      ["Vouchers", "", ""],
      ["Sl.No.", "Details", "Amount"],
      ...vouchers.map((v, idx) => [
        idx + 1,
        v.title,
        v.amount
      ]),
      ["", "Total", vouchers.reduce((sum, v) => sum + (Number(v.amount) || 0), 0)],
      ["", "", ""], // empty row for spacing
    ];

    // Prepare sales data rows (with headers)
    const salesHeaders = Object.keys(salesData[0] || {});
    const salesRows = [
      salesHeaders,
      ...salesData.map(row => salesHeaders.map(h => row[h]))
    ];

    // Calculate totals for sales
    const totalSalesAmount = salesData.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0);
    const totalVoucherAmount = vouchers.reduce((sum, v) => sum + (Number(v.amount) || 0), 0);
    const netTotal = totalSalesAmount - totalVoucherAmount;

    // Add sales totals at the end
    salesRows.push([]);
    salesRows.push(["TOTAL SALES AMOUNT", "", totalSalesAmount]);
    salesRows.push(["TOTAL VOUCHER AMOUNT", "", totalVoucherAmount]);
    salesRows.push(["NET SALES (SALES - VOUCHERS)", "", netTotal]);

    // Combine voucher and sales rows
    const finalRows = [...voucherRows, ...salesRows];

    // Create worksheet and workbook
    const worksheet = XLSX.utils.aoa_to_sheet(finalRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sales Report");

    const fileName = `${format(new Date(), "yyyy-MM-dd")}_Sales_Report.xlsx`;
    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(blob, fileName);
  };

  const toggleTowards = (field) => {
    setTowards((prev) => ({
      ...prev,
      [field]: { ...prev[field], checked: !prev[field].checked },
    }));
  };
  const updateTowardsDetails = (field, value) => {
    setTowards((prev) => ({ ...prev, [field]: { ...prev[field], details: value } }));
  };

  const addVoucher = () => {
    setVouchers((prev) => [...prev, { title: "", amount: 0 }]);
  };

  const updateVoucher = (idx, field, value) => {
    setVouchers((prev) =>
      prev.map((v, i) =>
        i === idx ? { ...v, [field]: field === "amount" ? Number(value) : value } : v
      )
    );
  };

  const removeVoucher = (idx) => {
    setVouchers((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="min-h-screen p-6 md:p-10 bg-gray-100">
      <div className="mx-auto max-w-3xl space-y-4">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">UDBHAV MOTORS — Billing</h1>
          <div className="flex gap-2">
            <button onClick={downloadSalesReport} className="rounded-xl px-4 py-2 bg-green-600 text-white">
              Sales Report Download
            </button>
          </div>
        </header>

        {/* Input Form */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-2xl shadow">
          {/* Bill No & Date */}
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-700">Bill No.</span>
            <input
              value={billNo}
              readOnly
              // onChange={(e) => {
              //   setBillNo(e.target.value);
              //   localStorage.setItem("udbhav-billno", e.target.value);
              // }}
              className="rounded-lg border px-3 py-2"
              placeholder="e.g., UM001"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-700">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border px-3 py-2"
            />
          </label>

          {/* Customer Details */}
          <label className="md:col-span-2 flex flex-col gap-1">
            <span className="text-sm text-gray-700">Customer Name</span>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="rounded-lg border px-3 py-2"
            />
          </label>
          <label className="md:col-span-2 flex flex-col gap-1">
            <span className="text-sm text-gray-700">Address</span>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-lg border px-3 py-2"
              rows={2}
            />
          </label>

          <label className="md:col-span-2 flex flex-col gap-1">
            <span className="text-sm text-gray-700">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border px-3 py-2"
              rows={2}
              placeholder="Enter description (use Enter for new lines)"
            />
          </label>

          {/* Towards & Payment Mode */}
          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Towards */}
            <fieldset className="border rounded-xl p-3">
              <legend className="px-2 text-sm text-gray-600">Towards</legend>
              <div className="space-y-3">
                {Object.entries(towards).map(([key, val]) => (
                  <div key={key} className="flex flex-col gap-1">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={val.checked}
                        onChange={() => toggleTowards(key)}
                      />
                      <span className="capitalize">{key} Amount</span>
                    </label>
                    {val.checked && (
                      <textarea
                        value={val.details}
                        onChange={(e) => updateTowardsDetails(key, e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                        rows={3}
                        placeholder="Enter details (use Enter for new lines)"
                      />
                    )}
                  </div>
                ))}
              </div>
            </fieldset>

            {/* Payment Mode */}
            <fieldset className="border rounded-xl p-3">
              <legend className="px-2 text-sm text-gray-600">Payment Mode</legend>
              <div className="flex flex-col gap-2 mb-3">
                <label className="flex flex-col gap-1">
                  <span className="text-sm text-gray-700">Amount</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="rounded-lg border px-3 py-2"
                    placeholder="Enter amount"
                  />
                </label>
                <span className="text-xs text-gray-500">In words: {amountWords}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {["Cash", "QR", "Cheque", "UPI"].map((k) => (
                  <label key={k} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={payment[k]}
                      onChange={(e) => setPayment((prev) => ({ ...prev, [k]: e.target.checked }))}
                    />
                    <span>{k}</span>
                  </label>
                ))}
              </div>

              {/* Conditional fields */}
              {payment.Cheque && (
                <div className="mt-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-700">Cheque Number</span>
                    <input
                      type="text"
                      value={payment.ChequeNumber}
                      onChange={(e) => setPayment((prev) => ({ ...prev, ChequeNumber: e.target.value }))}
                      className="rounded-lg border px-3 py-2"
                      placeholder="Enter cheque number"
                    />
                  </label>
                </div>
              )}

              {payment.UPI && (
                <div className="mt-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-700">UPI Transaction ID</span>
                    <input
                      type="text"
                      value={payment.UpiTxnId}
                      onChange={(e) => setPayment((prev) => ({ ...prev, UpiTxnId: e.target.value }))}
                      className="rounded-lg border px-3 py-2"
                      placeholder="Enter UPI transaction ID"
                    />
                  </label>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t pt-3">
                <span className="text-sm text-gray-600">Total</span>
                <span className="text-lg font-semibold">₹{total.toLocaleString("en-IN")}</span>
              </div>
            </fieldset>
          </div>
        </section>

        <div className="flex justify-end mb-4">
          <button
            onClick={downloadPDF}
            className="rounded-xl px-4 py-2 bg-black text-white"
          >
            Generate Bill 
          </button>
          <button
            onClick={() => {
              localStorage.setItem("udbhav-billno", billNo);
              const originalTitle = document.title;
              document.title = `UDBHAV_Bill_${billNo}`;
              window.print();
              document.title = originalTitle;
              setBillNo((billNo)=>billNo+1);
            }}
            className="rounded-xl px-4 py-2 bg-blue-600 text-white ml-3"
          >
            Print Bill
          </button>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow mb-4" style={{ display: "block" }}>
            <button
              onClick={addVoucher}
              className="mb-2 px-4 py-2 rounded-lg bg-black text-white font-semibold"
            >
              Add voucher
            </button>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border px-2 py-1 w-8">#</th>
                  <th className="border px-2 py-1">Voucher Title</th>
                  <th className="border px-2 py-1 w-24">Amount</th>
                  <th className="border px-2 py-1 w-12"></th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v, idx) => (
                  <tr key={idx} className="even:bg-gray-50">
                    <td className="border px-2 py-1 text-center">{idx + 1}</td>
                    <td className="border px-2 py-1">
                      <input
                        className="w-full border rounded px-2 py-1"
                        placeholder="Enter voucher title"
                        value={v.title}
                        onChange={e => updateVoucher(idx, "title", e.target.value)}
                      />
                    </td>
                    <td className="border px-2 py-1">
                      <input
                        type="number"
                        className="w-full border rounded px-2 py-1"
                        value={v.amount}
                        min={0}
                        onChange={e => updateVoucher(idx, "amount", e.target.value)}
                      />
                    </td>
                    <td className="border px-2 py-1 text-center">
                      <button
                        onClick={() => removeVoucher(idx)}
                        className="bg-black text-white rounded px-2 py-1"
                        title="Remove"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        {/* Printable Bill Preview */}
        <section ref={containerRef} className="bg-white p-6 rounded-2xl shadow print:shadow-none printable-bill">
          <div className="flex justify-between text-sm">
            <div>Bill No.: <span className="font-semibold">{billNo || "_____"}</span></div>
            <div>Date: <span className="font-semibold">{date ? format(new Date(date), "dd/MM/yyyy") : ""}</span></div>
          </div>

          {/* Header with Suzuki logo beside SUZUKI */}
          <div className="mt-2 text-center space-y-1">
            <div className="flex justify-center items-center gap-2">
              <img src="C:\Users\pooja\OneDrive\Desktop\Udbhav\udbhav-billing\Images\suzuki_logo.png" alt="Suzuki Logo" className="h-8 w-8 object-contain" />
              <h2 className="text-xl font-bold">SUZUKI</h2>
            </div>
            <h3 className="text-lg font-bold">UDBHAV MOTORS</h3>dis
            <p className="text-xs">Authorized Sales &amp; Service Centre</p>
            <p className="text-xs">#115, PSR Complex, Hosur Main Road, Chandapura, Anekal Taluk, Bengaluru – 560099</p>
            <p className="text-xs">Mobile No.: 9972743443</p>
          </div>

          {/* Customer info */}
          <div className="mt-4 grid grid-cols-1 gap-2 text-sm">
            <div>Customer Name: <span className="font-semibold">{customerName || "____________________________"}</span></div>
            <div>Address: <span className="font-semibold">{address || "_________________________________________"}</span></div>
            {description && (
              <div>Description: <span className="font-semibold whitespace-pre-wrap">{description}</span></div>
            )}
          </div>

          {/* Towards + total */}
          <div className="mt-4">
            <table className="w-full text-sm border">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border px-2 py-1 text-left">Towards</th>
                  <th className="border px-2 py-1 text-left">Details</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(towards).map(
                  ([key, val]) =>
                    val.checked && (
                      <tr key={key}>
                        <td className="border px-2 py-1 capitalize">{key} Amount</td>
                        <td className="border px-2 py-1 whitespace-pre-wrap">{val.details}</td>
                      </tr>
                    )
                )}
                <tr>
                  <td className="border px-2 py-1 font-semibold text-right">Total</td>
                  <td className="border px-2 py-1 font-semibold">₹{total.toLocaleString("en-IN")}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment method display */}
          <div className="mt-3 text-sm space-y-1">
            {payment.Cash && <div>Payment Method: <b>Cash</b></div>}
            {payment.QR && <div>Payment Method: <b>QR</b></div>}
            {payment.Cheque && <div>Payment Method: <b>Cheque</b> {payment.ChequeNumber && `(No: ${payment.ChequeNumber})`}</div>}
            {payment.UPI && <div>Payment Method: <b>UPI</b> {payment.UpiTxnId && `(Txn: ${payment.UpiTxnId})`}</div>}
            <div>Amount in words: <span className="font-semibold">{amountWords}</span></div>
          </div>

          {/* ✅ Seal & Signature in Preview */}
          <div className="flex justify-end items-center mt-10 mr-10">
            <div className="flex flex-col items-center">
              <img src="C:\Users\pooja\OneDrive\Desktop\Udbhav\udbhav-billing\Images\suzuki_seal.png" alt="Seal" className="w-24 h-24 object-contain" />
              <span className="mt-2 text-sm font-medium">Authorised Signature</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
