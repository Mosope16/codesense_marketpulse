'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface Step {
  id: 'welcome' | 'config' | 'confirm';
  label: string;
}

const steps: Step[] = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'config', label: 'Configuration' },
  { id: 'confirm', label: 'Confirm' },
];

export default function InstallationWizard() {
  // cast: in .tsx, useState<Step['id']>(...) parses as JSX to babel
  const [currentStep, setCurrentStep] = useState('welcome' as Step['id']);
  const [isOpen, setIsOpen] = useState(false);

  const nextStep = () => {
    const currentIndex = steps.findIndex(step => step.id === currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1].id);
    } else {
      setIsOpen(false);
    }
  };

  const close = () => {
    setIsOpen(false);
    setCurrentStep('welcome');
  };

  const handleConfirm = () => {
    // TODO: Handle confirmation logic
    setIsOpen(false);
  };

  const step = steps.find(s => s.id === currentStep);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Start Installation
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">{step.label}</h2>
              <button
                onClick={close}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            {currentStep === 'welcome' && (
              <p className="text-gray-600 mb-6">
                Welcome to the CodeSense Installation Wizard. This will guide you through setting up the application.
              </p>
            )}

            {currentStep === 'config' && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Application Name:</label>
                  <input
                    type="text"
                    defaultValue="CodeSense"
                    className="border rounded px-3 py-1 w-full"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Description:</label>
                  <input
                    type="text"
                    defaultValue="AI-powered code review platform"
                    className="border rounded px-3 py-1 w-full"
                  />
                </div>
              </div>
            )}

            {currentStep === 'confirm' && (
              <p className="text-gray-600 mb-6">
                Confirm the installation details above. Click 'Confirm' to proceed.
              </p>
            )}

            <div className="flex justify-end space-x-2 pt-6">
              <button
                onClick={close}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
              <button
                onClick={nextStep}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                disabled={currentStep === 'confirm'}
              >
                {currentStep === 'confirm' ? 'Confirm' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}