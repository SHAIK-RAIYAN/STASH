/**
 * Diagnostic script to list all available Gemini models for the API key
 * This helps diagnose why specific models return 404 errors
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

async function listAvailableModels() {
  console.log('\n🔍 Diagnosing Gemini API Model Access...\n');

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

    // Method 1: Try using SDK's listModels method (if available)
    console.log('\n📋 Method 1: Attempting to list models via SDK...');
    try {
      // Check if listModels method exists
      if (typeof genAI.listModels === 'function') {
        const models = await genAI.listModels();
        console.log('✅ SDK listModels() method available');
        console.log(`📦 Found ${models.length} models:\n`);
        models.forEach((model, index) => {
          console.log(`   ${index + 1}. ${model.name || model}`);
        });
        return;
      } else {
        console.log('⚠️  SDK listModels() method not available, trying direct API call...');
      }
    } catch (sdkError) {
      console.log('⚠️  SDK listModels() failed:', sdkError.message);
      console.log('   Trying direct API call instead...\n');
    }

    // Method 2: Direct API call to list models
    console.log('\n📋 Method 2: Making direct API call to list models...');
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    
    console.log(`🌐 Calling: ${apiUrl.replace(apiKey, 'YOUR_KEY')}...\n`);
    
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const responseText = await response.text();
    
    if (!response.ok) {
      console.error(`❌ API Request Failed (Status: ${response.status} ${response.statusText})\n`);
      console.error('📋 Response Body:');
      console.error('─'.repeat(50));
      
      try {
        const errorJson = JSON.parse(responseText);
        console.error(JSON.stringify(errorJson, null, 2));
        
        // Check for specific error messages
        if (errorJson.error) {
          console.error('\n🔍 Error Details:');
          console.error(`   Message: ${errorJson.error.message || 'N/A'}`);
          console.error(`   Status: ${errorJson.error.status || 'N/A'}`);
          
          if (errorJson.error.message) {
            const errorMsg = errorJson.error.message.toLowerCase();
            if (errorMsg.includes('location') || errorMsg.includes('region')) {
              console.error('\n⚠️  REGION RESTRICTION DETECTED!');
              console.error('   Your API key may be restricted to certain regions.');
              console.error('   This could explain why models are not accessible.');
            }
            if (errorMsg.includes('permission') || errorMsg.includes('access')) {
              console.error('\n⚠️  PERMISSION ISSUE DETECTED!');
              console.error('   Your API key may not have the required permissions.');
            }
            if (errorMsg.includes('quota') || errorMsg.includes('limit')) {
              console.error('\n⚠️  QUOTA ISSUE DETECTED!');
              console.error('   Your API key may have exceeded its quota.');
            }
          }
        }
      } catch (parseError) {
        console.error(responseText);
      }
      console.error('─'.repeat(50));
      process.exit(1);
    }

    // Parse successful response
    const data = JSON.parse(responseText);
    
    if (data.models && Array.isArray(data.models)) {
      console.log(`✅ SUCCESS! Found ${data.models.length} available models:\n`);
      console.log('─'.repeat(70));
      
      // Group models by type
      const modelGroups = {
        'gemini-1.5': [],
        'gemini-1.0': [],
        'gemini-pro': [],
        'gemini-flash': [],
        'other': []
      };

      data.models.forEach((model) => {
        const modelName = model.name || model;
        const displayName = model.displayName || modelName;
        const supportedMethods = model.supportedGenerationMethods || [];
        
        // Categorize model
        if (modelName.includes('gemini-1.5')) {
          modelGroups['gemini-1.5'].push({ name: modelName, displayName, methods: supportedMethods });
        } else if (modelName.includes('gemini-1.0')) {
          modelGroups['gemini-1.0'].push({ name: modelName, displayName, methods: supportedMethods });
        } else if (modelName.includes('gemini-pro')) {
          modelGroups['gemini-pro'].push({ name: modelName, displayName, methods: supportedMethods });
        } else if (modelName.includes('gemini-flash') || modelName.includes('flash')) {
          modelGroups['gemini-flash'].push({ name: modelName, displayName, methods: supportedMethods });
        } else {
          modelGroups['other'].push({ name: modelName, displayName, methods: supportedMethods });
        }
      });

      // Print grouped models
      Object.entries(modelGroups).forEach(([group, models]) => {
        if (models.length > 0) {
          console.log(`\n📦 ${group.toUpperCase()} Models (${models.length}):`);
          models.forEach((model, index) => {
            console.log(`   ${index + 1}. ${model.name}`);
            if (model.displayName && model.displayName !== model.name) {
              console.log(`      Display: ${model.displayName}`);
            }
            if (model.methods && model.methods.length > 0) {
              const hasGenerateContent = model.methods.includes('generateContent');
              console.log(`      Methods: ${model.methods.join(', ')}`);
              if (!hasGenerateContent) {
                console.log(`      ⚠️  WARNING: generateContent not supported!`);
              }
            }
          });
        }
      });

      console.log('\n─'.repeat(70));
      console.log('\n💡 Recommendations:');
      
      // Find models that support generateContent
      const usableModels = data.models.filter(model => {
        const methods = model.supportedGenerationMethods || [];
        return methods.includes('generateContent');
      });

      if (usableModels.length > 0) {
        console.log(`\n✅ Found ${usableModels.length} models that support generateContent:`);
        usableModels.forEach((model, index) => {
          const modelName = model.name || model;
          console.log(`   ${index + 1}. ${modelName}`);
        });
        console.log('\n   You can use any of these model names in your code.');
      } else {
        console.log('\n⚠️  WARNING: No models found that support generateContent!');
        console.log('   This may indicate an API key permission issue.');
      }

      // Check for specific model we're trying to use
      const targetModel = 'gemini-1.5-flash';
      const hasTargetModel = data.models.some(model => {
        const modelName = model.name || model;
        return modelName.includes(targetModel) || modelName === targetModel;
      });

      if (!hasTargetModel) {
        console.log(`\n❌ Model "${targetModel}" is NOT available for your API key.`);
        console.log('   This explains the 404 error you\'re experiencing.');
      } else {
        console.log(`\n✅ Model "${targetModel}" IS available for your API key.`);
        console.log('   The 404 error may be due to a different issue (API version, endpoint, etc.).');
      }

    } else {
      console.error('❌ Unexpected response format:');
      console.error(JSON.stringify(data, null, 2));
      process.exit(1);
    }

  } catch (error) {
    // Handle errors
    console.error('\n❌ ERROR: Failed to list models\n');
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
    console.error('   1. Network connectivity problem');
    console.error('   2. API key is invalid or expired');
    console.error('   3. API endpoint may have changed');
    console.error('   4. Region/geographic restrictions');
    console.error('\n🔗 Check API status: https://status.cloud.google.com/');
    
    process.exit(1);
  }
}

// Run the diagnostic
listAvailableModels().catch((error) => {
  console.error('\n💥 Unexpected error:', error);
  process.exit(1);
});

