const fs = require('fs');
const path = require('path');
const { generateOrderA4Pdf } = require('../server/pdfGenerator');

async function run() {
  const inputDir = path.join(__dirname, 'input_photos');
  const outputDir = path.join(__dirname, 'output_pdf');

  if (!fs.existsSync(inputDir)) fs.mkdirSync(inputDir, { recursive: true });
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const validExts = ['.jpg', '.jpeg', '.png', '.webp'];
  const files = fs.readdirSync(inputDir).filter(f => validExts.includes(path.extname(f).toLowerCase()));

  console.log('\n========================================================');
  console.log('   📸 POLAROID SNAPZZ - OFFLINE A4 PRINT GENERATOR      ');
  console.log('========================================================\n');

  if (files.length === 0) {
    console.log('⚠️  No photos found in:');
    console.log(`   ${inputDir}`);
    console.log('\n👉 Instructions:');
    console.log('   1. Copy your photos (.jpg, .png, .webp) into the "input_photos" folder');
    console.log('   2. Double-click GENERATE_SMALL_12_PER_PAGE.bat or GENERATE_LARGE_6_PER_PAGE.bat');
    console.log('   3. Your print-ready A4 PDF will generate and open instantly!\n');
    return;
  }

  // Check argument: "large" or "small" (default: small)
  const isLarge = process.argv.includes('--large');
  const templateType = isLarge ? 'Large Pack' : 'Small Pack';
  const perSheet = isLarge ? 6 : 12;
  const sheetCount = Math.ceil(files.length / perSheet);

  console.log(`🖼️  Format: ${isLarge ? 'Large Polaroids (6 per A4 sheet)' : 'Small Polaroids (12 per A4 sheet)'}`);
  console.log(`📁  Found: ${files.length} photo(s)`);
  console.log(`📄  Output: ${sheetCount} A4 Page(s)\n`);
  console.log('⚙️  Processing 300 DPI high-resolution vectors...');

  const photos = files.map(filename => {
    const fullPath = path.join(inputDir, filename);
    const captionName = path.parse(filename).name;
    // If filename has a caption format like "photo__My Caption.jpg", extract it
    const caption = captionName.includes('__') ? captionName.split('__')[1].trim() : '';

    return {
      buffer: fs.readFileSync(fullPath),
      originalName: filename,
      caption
    };
  });

  const orderData = {
    id: 'LOCAL_' + Math.floor(1000 + Math.random() * 9000),
    package_type: templateType,
    package_quantity: photos.length
  };

  const pdfBuffer = await generateOrderA4Pdf(orderData, photos, null);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outFileName = `Polaroids_${isLarge ? 'LARGE' : 'SMALL'}_${files.length}photos_${timestamp}.pdf`;
  const outPath = path.join(outputDir, outFileName);

  fs.writeFileSync(outPath, pdfBuffer);

  console.log('\n🎉 ========================================================');
  console.log('   ✅ PDF CREATED SUCCESSFULLY!');
  console.log(`   📂 File: ${outPath}`);
  console.log('========================================================\n');

  // Open the PDF automatically on Windows
  try {
    require('child_process').exec(`start "" "${outPath}"`);
  } catch {
    // Ignore error if open fails
  }
}

run().catch(err => {
  console.error('\n❌ Error generating PDF:', err.message);
});
