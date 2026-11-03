const fs = require('fs');
const path = require('path');
const { generateOrderA4Pdf } = require('../server/pdfGenerator');

async function run() {
  const inputDir = path.join(__dirname, 'input_photos');
  const outputDir = path.join(__dirname, 'output_pdf');
  const downloadsDir = path.join(process.env.USERPROFILE || 'C:\\Users\\bharg', 'Downloads');

  if (!fs.existsSync(inputDir)) fs.mkdirSync(inputDir, { recursive: true });
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const isMicro = process.argv.includes('--micro') || process.argv.includes('--nano') || process.argv.includes('--phonecase') || process.argv.includes('-p') || process.argv.includes('--56') || process.argv.includes('--30');
  const isMedium = !isMicro && (process.argv.includes('--medium') || process.argv.includes('--9') || process.argv.includes('-m'));
  const perSheet = isMicro ? 56 : isMedium ? 9 : 12;
  const formatName = isMicro ? 'Phone Case Nano Polaroids (56 Prints / A4 Sheet)' : isMedium ? 'Medium Polaroids (9 Prints / A4 Sheet)' : 'Mini Polaroids (12 Prints / A4 Sheet)';
  const dimensionsDesc = isMicro ? 'Card: 25 × 32 mm | Photo: 21 × 22 mm (Fits 4-6 in Phone Back Cover!)' : isMedium ? 'Card: 63 × 88 mm | Photo: 55 × 63 mm (Bigger!)' : 'Card: 62 × 68 mm | Photo: 55 × 48 mm (Wallet Size)';

  const validExts = ['.jpg', '.jpeg', '.png', '.webp'];
  const files = fs.readdirSync(inputDir).filter(f => validExts.includes(path.extname(f).toLowerCase()));

  console.log('\n================================================================');
  console.log(`   📸 POLAROID SNAPZZ - A4 PRINT GENERATOR                      `);
  console.log(`   Format: ${formatName}                                       `);
  console.log(`   ${dimensionsDesc}                                            `);
  console.log('================================================================\n');

  if (files.length === 0) {
    console.log('⚠️  No photos found in:');
    console.log(`   ${inputDir}`);
    console.log('\n👉 Quick Instructions:');
    console.log('   1. Copy your photos (.jpg, .png, .webp) into the "input_photos" folder');
    console.log('   2. Double-click:');
    console.log('      • GENERATE_PHONECASE_NANO_56_PER_PAGE.bat (for 56 tiny phone case prints/sheet)');
    console.log('      • GENERATE_MINI_12_PER_PAGE.bat          (for 12 prints/sheet)');
    console.log('      • GENERATE_MEDIUM_9_PER_PAGE.bat         (for 9 bigger prints/sheet)');
    console.log('   3. Your print-ready A4 PDF will generate and open instantly!\n');
    return;
  }

  const sheetCount = Math.ceil(files.length / perSheet);

  console.log(`🖼️  Format: ${formatName}`);
  console.log(`📁  Found: ${files.length} photo(s)`);
  console.log(`📄  Output: ${sheetCount} A4 Sheet(s)\n`);
  console.log('⚙️  Processing 300 DPI high-resolution vectors & cropping...');

  const photos = files.map(filename => {
    const fullPath = path.join(inputDir, filename);
    const captionName = path.parse(filename).name;
    const caption = captionName.includes('__') ? captionName.split('__')[1].trim() : '';

    return {
      buffer: fs.readFileSync(fullPath),
      originalName: filename,
      caption
    };
  });

  const orderData = {
    id: (isMicro ? 'NANO_' : isMedium ? 'MED_' : 'MINI_') + Math.floor(1000 + Math.random() * 9000),
    package_type: isMicro ? 'Phone Case Pack' : isMedium ? 'Medium Pack' : 'Small Pack',
    package_quantity: photos.length
  };

  const pdfBuffer = await generateOrderA4Pdf(orderData, photos, null);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const typeTag = isMicro ? 'PhoneCase_Nano_56perSheet' : isMedium ? 'Medium_9perSheet' : 'Mini_12perSheet';
  const outFileName = `${typeTag}_Polaroids_${files.length}photos_${timestamp}.pdf`;
  
  const outPath1 = path.join(outputDir, outFileName);
  fs.writeFileSync(outPath1, pdfBuffer);

  let outPath2 = null;
  if (fs.existsSync(downloadsDir)) {
    outPath2 = path.join(downloadsDir, outFileName);
    try {
      fs.writeFileSync(outPath2, pdfBuffer);
    } catch {
      outPath2 = null;
    }
  }

  console.log('\n🎉 ================================================================');
  console.log('   ✅ PRINT-READY A4 PDF CREATED SUCCESSFULLY!');
  console.log(`   📂 Saved in tool: ${outPath1}`);
  if (outPath2) {
    console.log(`   📂 Copied to Downloads: ${outPath2}`);
  }
  console.log('================================================================\n');

  // Open the PDF automatically on Windows
  try {
    const openTarget = outPath2 || outPath1;
    require('child_process').exec(`start "" "${openTarget}"`);
  } catch {
    // Ignore if auto-open fails
  }
}

run().catch(err => {
  console.error('\n❌ Error generating PDF:', err.message);
});
