/**
 * Verification script for Gemini API access
 * Tests if the GEMINI_API_KEY has access to the gemini-1.5-flash model
 * This isolates API connection issues from Next.js framework problems
 */

// Try to load dotenv, but continue if it's not available
try {
  require('dotenv').config();
} catch (error) {
  // If dotenv is not installed, try to manually load .env file
  const fs = require('fs');
  const path = require('path');
  const envPath = path.join(__dirname, '..', '.env');
  
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const [key, ...valueParts] = trimmedLine.split('=');
        if (key && valueParts.length > 0) {
          const value = valueParts.join('=').trim().replace(/^["']|["']$/g, '');
          process.env[key.trim()] = value;
        }
      }
    });
    console.log('📄 Loaded .env file manually (dotenv not installed)');
  } else {
    console.warn('⚠️  .env file not found. Make sure GEMINI_API_KEY is set in environment variables.');
  }
}

const { GoogleGenerativeAI } = require('@google/generative-ai');

async function verifyGeminiAccess() {
  console.log('\n🔍 Verifying Gemini API Access...\n');

  // Check if API key exists
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.error('❌ ERROR: GEMINI_API_KEY is not set in environment variables.');
    console.error('   Please set it in your .env file or environment variables.');
    process.exit(1);
  }

  // Log first 4 characters to verify it's the correct key
  const apiKeyPrefix = apiKey.substring(0, 4);
  console.log(`🔑 API Key prefix: ${apiKeyPrefix}...`);
  console.log(`📏 API Key length: ${apiKey.length} characters\n`);

  try {
    // Initialize Gemini client
    console.log('🚀 Initializing GoogleGenerativeAI client...');
    const genAI = new GoogleGenerativeAI(apiKey);

    // Get the model
    console.log('📦 Getting model: gemini-1.5-flash...');
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Test with a simple prompt
    console.log('💬 Sending test prompt: "Hello, are you working?"...\n');
    const result = await model.generateContent('Hello, are you working?');
    const response = await result.response;
    const text = response.text();

    // Success!
    console.log('✅ SUCCESS! Model is working.\n');
    console.log('📝 Model Response:');
    console.log('─'.repeat(50));
    console.log(text);
    console.log('─'.repeat(50));
    console.log('\n✨ Your API key has access to gemini-1.5-flash model!');
    
    process.exit(0);
  } catch (error) {
    // Handle errors
    console.error('\n❌ ERROR: Failed to connect to Gemini API\n');
    console.error('📋 Error Details:');
    console.error('─'.repeat(50));
    console.error('Error Message:', error.message || String(error));
    console.error('─'.repeat(50));
    
    if (error.stack) {
      console.error('\n📚 Stack Trace:');
      console.error(error.stack);
    }

    // Provide helpful suggestions
    console.error('\n💡 Possible Issues:');
    console.error('   1. API key may not have access to gemini-1.5-flash model');
    console.error('   2. API key may be invalid or expired');
    console.error('   3. Your region may not support this model');
    console.error('   4. API quota may be exceeded');
    console.error('\n🔗 Check available models: https://ai.google.dev/models');
    
    process.exit(1);
  }
}

// Run the verification
verifyGeminiAccess().catch((error) => {
  console.error('\n💥 Unexpected error:', error);
  process.exit(1);
});

