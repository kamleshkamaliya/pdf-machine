"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

function FaqItem({ question, answer }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-slate-100 last:border-0 transition-all duration-300">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full py-4 md:py-6 flex items-center justify-between text-left cursor-pointer group"
      >
        <span className={`text-[14px] md:text-[16px] font-bold tracking-tight transition-colors duration-300 ${isOpen ? 'text-[#FF3B1D]' : 'text-slate-800 group-hover:text-slate-900'}`}>
          {question}
        </span>
        
        <div className={`p-1.5 rounded-full transition-all duration-300 ${isOpen ? 'bg-orange-50 text-[#FF3B1D] rotate-180' : 'bg-slate-50 text-slate-400 group-hover:bg-slate-100'}`}>
           <ChevronDown className="w-4 h-4" />
        </div>
      </button>
      
      <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isOpen ? 'max-h-96 opacity-100 pb-6' : 'max-h-0 opacity-0'}`}>
        <p className="text-slate-500 font-medium leading-relaxed text-[13px] md:text-[15px] max-w-[90%]">
          {answer}
        </p>
      </div>
    </div>
  );
}

export default function HomeFaq() {
  return (
    <div className="bg-white rounded-[2.5rem] p-4 md:p-10 shadow-[0_10px_50px_rgba(0,0,0,0.03)] border border-slate-50">
      <FaqItem
        question="What is PDFMachine.pro?"
        answer="PDFMachine.pro is an online platform offering 12 free PDF and document tools, including PDF merging, splitting, compression, conversion, electronic signing, password protection, and AI-powered document assistance."
      />
      <FaqItem
        question="Is PDF Machine free to use?"
        answer="Yes. PDF Machine offers free online PDF tools without a paid subscription. File size, page count, and AI usage limits may apply."
      />
      <FaqItem
        question="Do I need to create an account?"
        answer="No account is required to access the public PDF tools."
      />
      <FaqItem
        question="Can I use PDF Machine on my mobile phone?"
        answer="Yes. PDF Machine can be accessed through modern mobile and desktop web browsers without installing additional software."
      />
      <FaqItem
        question="Which file formats does PDF Machine support?"
        answer="Depending on the selected tool, PDF Machine supports PDF documents, JPG and PNG images, and Microsoft Word DOC and DOCX files."
      />
      <FaqItem
        question="Does PDF compression reduce document quality?"
        answer="Compression may reduce image quality depending on the selected compression level. Standard compression offers a balance between file size and quality."
      />
      <FaqItem
        question="Can PDF Machine convert scanned PDFs to Word?"
        answer="Yes. The PDF to Word tool supports English OCR for scanned PDF documents. Conversion accuracy depends on scan quality and document complexity."
      />
      <FaqItem
        question="How does PDF Machine process uploaded files?"
        answer="Some tools process files in your browser, while others use server-side processing. AI tools may use external AI services. Avoid uploading sensitive documents and review the Privacy Policy."
      />
      <FaqItem
        question="Does PDF Machine offer AI-powered PDF tools?"
        answer="Yes. PDF Machine offers an AI Resume Checker and Chat with PDF. AI responses may contain errors, and usage limits apply."
      />
    </div>
  );
}