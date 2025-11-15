const mainInit = require("./main.js")
const fs = require('fs');

// ╔═══════════════════════════════════════════════════════════════════╗
// ║                   MOONSEC DEOBFUSCATOR PIPELINE                   ║
// ╚═══════════════════════════════════════════════════════════════════╝

console.log("\n");
console.log("╔═══════════════════════════════════════════════════════════════════╗");
console.log("║            MoonSec Lua Deobfuscator - Processing Pipeline         ║");
console.log("╚═══════════════════════════════════════════════════════════════════╝\n");

// ─────────────────────────────────────────────────────────────────────
// STAGE 1: Load Input File
// ─────────────────────────────────────────────────────────────────────

console.log("📂 STAGE 1: Loading input file...");
let File;
try {
  File = fs.readFileSync("input.lua", "utf-8");
  console.log(`   ✓ Loaded input.lua (${File.length} characters)`);
} catch {
  throw new Error("❌ input.lua is missing. Please ensure input.lua exists in the project root.");
}

// ─────────────────────────────────────────────────────────────────────
// STAGE 2: Run MoonSec Deobfuscator
// ─────────────────────────────────────────────────────────────────────

console.log("\n🔍 STAGE 2: Running MoonSec deobfuscator...");
let Paint = mainInit(File, {
  debug: true,
  leo_VM: process.argv[2] === "no_leo"
});
console.log("   ✓ Deobfuscation complete");

// ─────────────────────────────────────────────────────────────────────
// STAGE 3: Clean & Format Output
// ─────────────────────────────────────────────────────────────────────

console.log("\n🧹 STAGE 3: Cleaning and formatting...\n");

try {
    // Load deobfuscated code
    let code = fs.readFileSync('FILE_MAIN/EnumDumpTesting.lua', 'utf-8');
    console.log(`   📄 Loaded EnumDumpTesting.lua (${code.length} characters)`);
    
    // ─── Step 3.1: Remove Watermarks ───
    console.log("   → Removing watermarks...");
    code = code.replace(/-- VIP: 0\s+local L_0_F0_ = \w+;[\s\S]*?else\s+-- VIP: \d+\s+/gm, '');
    code = code.replace(/\s*-- VIP: \d+\s*/g, '\n');
    code = code.replace(/\n\n\n+/g, '\n\n');
    code = code.trim();
    console.log("      ✓ Watermarks removed");
    
    // ─── Step 3.2: Extract Variables ───
    console.log("   → Analyzing variables...");
    let varIndex = 0;
    const varMap = {};
    const allVars = code.match(/L_\d+_F\d+_/g);
    if (allVars) {
        const uniqueVars = [...new Set(allVars)].sort();
        uniqueVars.forEach(v => {
            varMap[v] = `v${varIndex++}`;
        });
        console.log(`      ✓ Found ${uniqueVars.length} unique variables`);
    }
    
    // ─── Step 3.3: Rename Variables ───
    console.log("   → Renaming variables to simplified names...");
    for (const [oldVar, newVar] of Object.entries(varMap)) {
        code = code.replace(new RegExp(oldVar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), newVar);
    }
    console.log(`      ✓ Renamed ${Object.keys(varMap).length} variables`);
    
    // ─── Step 3.4: Syntax Cleanup ───
    console.log("   → Cleaning syntax...");
    code = code.replace(/\["(\w+)"\]/g, '.$1');  // bracket → dot notation
    code = code.replace(/;$/gm, '');              // remove semicolons
    code = code.replace(/\n\n\n+/g, '\n\n');      // excess blank lines
    console.log("      ✓ Syntax cleaned");
    
    // ─── Step 3.5: Optimize Chained Assignments ───
    console.log("   → Optimizing chained assignments...");
    
    let optimizations = 0;
    let continueOptimizing = true;
    
    while (continueOptimizing) {
        continueOptimizing = false;
        const lines = code.split('\n');
        
        for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            const nextLine = lines[i + 1].trim();
            
            // Pattern: (local) varName = base, (optional) varName = varName.prop
            const assignMatch = line.match(/^(local\s+)?(\w+)\s*=\s*(.+)$/);
            const reassignMatch = nextLine.match(/^(\w+)\s*=\s*\1\.(\w+)$/);
            
            if (assignMatch && reassignMatch) {
                const [, localKw, var1, value1] = assignMatch;
                const [, var2, prop] = reassignMatch;
                
                if (var1 === var2) {
                    lines[i] = `${localKw || ''}${var1} = ${value1}.${prop}`;
                    lines.splice(i + 1, 1);
                    continueOptimizing = true;
                    optimizations++;
                    break;
                }
            }
        }
        
        if (continueOptimizing) {
            code = lines.join('\n');
        }
    }
    
    if (optimizations > 0) {
        console.log(`      ✓ Collapsed ${optimizations} chained assignments`);
    }
    
    // ─── Step 3.6: Inline Simple Variable Usage ───
    console.log("   → Inlining simple assignments...");
    
    let codeLines = code.split('\n');
    let inlineCount = 0;
    let continueInlining = true;
    
    while (continueInlining) {
        continueInlining = false;
        const varAssignments = {};
        const varUsageCount = {};
        
        // First pass: identify simple assignments
        for (let i = 0; i < codeLines.length; i++) {
            const line = codeLines[i].trim();
            
            // Match: local varName = simpleValue or varName = simpleValue
            const assignMatch = line.match(/^(local\s+)?(\w+)\s*=\s*(\w+(?:\.\w+)*)$/);
            if (assignMatch) {
                const [, localKw, varName, value] = assignMatch;
                varAssignments[varName] = { value, hasLocal: !!localKw, lineIndex: i };
                varUsageCount[varName] = 0;
            }
        }
        
        // Count usages (excluding the definition line)
        for (let i = 0; i < codeLines.length; i++) {
            const line = codeLines[i];
            for (const varName in varAssignments) {
                if (varAssignments[varName].lineIndex === i) continue;
                const regex = new RegExp(`\\b${varName}\\b`, 'g');
                const matches = line.match(regex);
                if (matches) {
                    varUsageCount[varName] += matches.length;
                }
            }
        }
        
        // Inline variables used only once
        for (const varName in varAssignments) {
            if (varUsageCount[varName] === 1) {
                const { value, lineIndex } = varAssignments[varName];
                
                codeLines.splice(lineIndex, 1);
                
                // Inline in remaining lines
                for (let j = 0; j < codeLines.length; j++) {
                    codeLines[j] = codeLines[j].replace(new RegExp(`\\b${varName}\\b`, 'g'), value);
                }
                
                continueInlining = true;
                inlineCount++;
                break;
            }
        }
    }
    
    if (inlineCount > 0) {
        console.log(`      ✓ Inlined ${inlineCount} simple variables`);
    }
    
    code = codeLines.join('\n');
    
    // ─── Step 3.6b: Add local keywords to first declarations ───
    console.log("   → Optimizing variable declarations...");
    
    let declCount = 0;
    codeLines = code.split('\n');
    const globalVars = new Set();
    
    for (let i = 0; i < codeLines.length; i++) {
        const line = codeLines[i].trim();
        
        // Track already declared variables
        const localMatch = line.match(/^local\s+(\w+)/);
        if (localMatch) {
            globalVars.add(localMatch[1]);
        }
    }
    
    // Second pass: add local to first assignments
    for (let i = 0; i < codeLines.length; i++) {
        const line = codeLines[i].trim();
        const assignMatch = line.match(/^(\w+)\s*=\s*([\w.]+(?:\.[\w]+)*)$/);
        
        if (assignMatch && !line.startsWith('local')) {
            const varName = assignMatch[1];
            
            if (!globalVars.has(varName)) {
                codeLines[i] = 'local ' + line;
                globalVars.add(varName);
                declCount++;
            }
        }
    }
    
    if (declCount > 0) {
        console.log(`      ✓ Added local to ${declCount} first declarations`);
    }
    
    code = codeLines.join('\n');
    
    // ─── Step 3.7: Format Indentation ───
    console.log("   → Formatting indentation...");
    const linesToFormat = code.split('\n');
    const formatted = [];
    let indent = 0;
    
    for (const line of linesToFormat) {
        const trimmed = line.trim();
        
        if (!trimmed) {
            formatted.push('');
            continue;
        }
        
        if (trimmed === 'else' || trimmed === 'end') {
            indent = Math.max(0, indent - 1);
        }
        
        formatted.push('\t'.repeat(indent) + trimmed);
        
        if (trimmed.startsWith('if ') || trimmed === 'else' || 
            trimmed.startsWith('function ') || trimmed.endsWith(' then')) {
            indent++;
        }
    }
    
    let finalCode = formatted.join('\n');
    finalCode = finalCode.replace(/\n\n\n+/g, '\n\n');
    finalCode = finalCode.trim();
    console.log("      ✓ Indentation formatted");
    
    // ─── Step 3.6: Add Header ───
    const header = `-- Deobfuscated by MoonSec Deobfuscator
-- Simplified variable names for readability

`;
    finalCode = header + finalCode;
    
    // ─────────────────────────────────────────────────────────────────────
    // STAGE 4: Save Output
    // ─────────────────────────────────────────────────────────────────────
    
    console.log("\n💾 STAGE 4: Saving output...");
    fs.writeFileSync('FILE_MAIN/cleaned_output.lua', finalCode, 'utf-8');
    const outputSize = finalCode.length;
    const outputLines = finalCode.split('\n').length;
    console.log(`   ✓ Saved to FILE_MAIN/cleaned_output.lua`);
    console.log(`   → File size: ${outputSize} characters | ${outputLines} lines\n`);
    
    // ─────────────────────────────────────────────────────────────────────
    // STAGE 5: Display Results
    // ─────────────────────────────────────────────────────────────────────
    
    console.log("╔═══════════════════════════════════════════════════════════════════╗");
    console.log("║                        DEOBFUSCATED OUTPUT                         ║");
    console.log("╚═══════════════════════════════════════════════════════════════════╝\n");
    console.log(finalCode);
    console.log("\n╔═══════════════════════════════════════════════════════════════════╗");
    console.log("║                      PROCESSING COMPLETE                          ║");
    console.log("╚═══════════════════════════════════════════════════════════════════╝\n");
    
    console.log("📋 Summary:");
    console.log(`   • Output file: FILE_MAIN/cleaned_output.lua`);
    console.log(`   • Variables renamed: ${Object.keys(varMap).length}`);
    console.log(`   • Output lines: ${outputLines}`);
    console.log(`   • Naming scheme: v0, v1, v2, etc.\n`);
    
} catch (err) {
    console.error("\n╔═══════════════════════════════════════════════════════════════════╗");
    console.error("║                         ERROR OCCURRED                            ║");
    console.error("╚═══════════════════════════════════════════════════════════════════╝\n");
    console.error(`❌ Error: ${err.message}\n`);
    console.error(err.stack);
}