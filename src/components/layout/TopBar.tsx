import React from 'react';
import { Search, Radio, UploadCloud, Menu } from 'lucide-react';

interface TopBarProps {
  currentTitle: string;
  onOpenNavigation: () => void;
  onOpenSearch: () => void;
  onStartRecord: () => void;
  onOpenUpload: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ currentTitle, onOpenNavigation, onOpenSearch, onStartRecord, onOpenUpload }) => (
  <header className="workspace-topbar">
    <div className="workspace-topbar-title">
      <button type="button" className="workspace-menu-button workspace-icon-button" onClick={onOpenNavigation} aria-label="Ouvrir la navigation" aria-controls="workspace-navigation"><Menu size={21} /></button>
      <span className="workspace-breadcrumb">Espace de travail <span aria-hidden="true">/</span> <strong>{currentTitle}</strong></span>
    </div>
    <div className="workspace-topbar-actions">
      <button type="button" className="workspace-search-button" onClick={onOpenSearch} aria-label="Rechercher une séance, une décision ou un participant"><Search size={17} /><span>Rechercher</span><kbd>⌘ K</kbd></button>
      <button type="button" className="workspace-toolbar-button" onClick={onOpenUpload} aria-label="Importer un enregistrement"><UploadCloud size={17} /><span>Importer</span></button>
      <button type="button" className="workspace-toolbar-button workspace-primary" onClick={onStartRecord}><Radio size={16} /><span>Enregistrer</span></button>
    </div>
  </header>
);
