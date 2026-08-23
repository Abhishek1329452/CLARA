import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Upload, X, FileText, Image, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface ProcessedFile {
  id?: string;
  filename: string;
  size: number;
  confidence_score?: number;
  extraction_errors?: string[];
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
}

interface UploadReportBoxProps {
  patientId?: string;
  onReportGenerated?: (claraReport: any) => void;
}

export default function UploadReportBox({ patientId, onReportGenerated }: UploadReportBoxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [processedFiles, setProcessedFiles] = useState<ProcessedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [claraReport, setClaraReport] = useState<any>(null);

  const handleFileSelection = (files: FileList | null) => {
    if (files) {
      const newFiles = Array.from(files).filter(file => {
        const validTypes = [
          'application/pdf',
          'image/png',
          'image/jpeg',
          'image/jpg',
          'image/tiff',
          'image/bmp'
        ];
        const maxSize = 10 * 1024 * 1024; // 10MB
        return validTypes.includes(file.type) && file.size <= maxSize;
      });
      setSelectedFiles([...selectedFiles, ...newFiles]);
    }
  };

  const uploadFiles = async () => {
    if (selectedFiles.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      selectedFiles.forEach(file => {
        formData.append('medical_files', file);
      });

      if (patientId) {
        formData.append('patient_id', patientId);
      }

      const response = await fetch('/api/medical-analysis/generate-clara-report', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        // Create processed files from the uploaded files with success status
        const processedFilesData = selectedFiles.map((file, index) => ({
          id: `file-${index}`,
          filename: file.name,
          size: file.size,
          confidence_score: result.data.processing_info?.extraction_confidence / 100 || 0.8,
          status: 'completed' as const,
          extraction_errors: []
        }));

        setProcessedFiles(processedFilesData);
        setClaraReport(result.data.report);
        setSelectedFiles([]);

        if (result.data.report && onReportGenerated) {
          onReportGenerated(result.data.report);
        }
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Upload failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    handleFileSelection(files);
  };

  const removeFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
  };

  const getFileIcon = (file: File) => {
    if (file.type === 'application/pdf') {
      return <FileText className="h-4 w-4 text-red-500" />;
    } else if (file.type.startsWith('image/')) {
      return <Image className="h-4 w-4 text-blue-500" />;
    }
    return <FileText className="h-4 w-4 text-gray-500" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center mb-4">
        <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
          <Upload className="h-6 w-6 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="ml-3 text-lg font-semibold text-gray-900 dark:text-white">
          Upload Reports
        </h3>
      </div>

      <p className="text-gray-600 dark:text-gray-300 mb-4 text-sm">
        Upload your medical reports (PDF, PNG, JPG, TIFF) for AI analysis and CLARA report generation.
      </p>

      {/* File Upload Area */}
      <div
        className={`border-2 border-dashed rounded-lg p-6 mb-4 text-center transition-colors duration-200 ${
          isDragging
            ? 'border-green-400 bg-green-50 dark:bg-green-900/20'
            : 'border-gray-300 dark:border-gray-600 hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-900/20'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <Upload className={`h-8 w-8 mx-auto mb-3 ${isDragging ? 'text-green-500' : 'text-gray-400'}`} />
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
          {isDragging ? 'Drop your files here' : 'Drag & drop files here or'}
        </p>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg text-sm transition-colors duration-200 font-medium"
        >
          Browse Files
        </button>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          Supports PDF and image files up to 10MB
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          accept=".pdf,.png,.jpg,.jpeg,.tiff,.bmp"
          onChange={(e) => handleFileSelection(e.target.files)}
        />
      </div>

      {/* Selected Files */}
      {selectedFiles.length > 0 && (
        <div className="space-y-2 max-h-40 overflow-y-auto mb-4">
          <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
            Selected Files ({selectedFiles.length})
          </h4>
          {selectedFiles.map((file, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center space-x-3">
                {getFileIcon(file)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {formatFileSize(file.size)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => removeFile(index)}
                disabled={isUploading}
                className="text-red-500 hover:text-red-700 disabled:text-gray-400 p-1 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-200"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload Button */}
      {selectedFiles.length > 0 && (
        <motion.button
          onClick={uploadFiles}
          disabled={isUploading}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors duration-200 flex items-center justify-center space-x-2"
          whileHover={{ scale: isUploading ? 1 : 1.02 }}
          whileTap={{ scale: isUploading ? 1 : 0.98 }}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Processing Reports...</span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              <span>Upload & Generate CLARA Report</span>
            </>
          )}
        </motion.button>
      )}

      {/* Processed Files */}
      {processedFiles.length > 0 && (
        <div className="mt-6 space-y-2">
          <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
            Processed Files ({processedFiles.length})
          </h4>
          {processedFiles.map((file, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center space-x-3">
                <FileText className="h-4 w-4 text-red-500" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">
                    {file.filename}
                  </p>
                  <div className="flex items-center space-x-2 text-xs">
                    {file.confidence_score && (
                      <span className="text-green-600">
                        {Math.round(file.confidence_score * 100)}% confidence
                      </span>
                    )}
                    {file.error && (
                      <span className="text-red-600">{file.error}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center">
                {file.status === 'completed' && <CheckCircle className="h-4 w-4 text-green-500" />}
                {file.status === 'failed' && <AlertCircle className="h-4 w-4 text-red-500" />}
                {file.status === 'processing' && <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CLARA Report Generated */}
      {claraReport && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800"
        >
          <div className="flex items-center space-x-2 mb-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <h4 className="font-medium text-green-800 dark:text-green-200">
              CLARA Report Generated Successfully
            </h4>
          </div>
          <p className="text-sm text-green-700 dark:text-green-300">
            Your medical reports have been analyzed and a comprehensive CLARA report has been generated.
            Clinical trial recommendations are now available.
          </p>
        </motion.div>
      )}
    </motion.div>
  );
}