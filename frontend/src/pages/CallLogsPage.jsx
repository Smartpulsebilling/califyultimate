/**
 * CallLogsPage - View call history and recordings
 * Shows all call sessions with filtering, search, and audio playback
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { sessionsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const CallLogsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // State
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState(null);
  const [playingAudio, setPlayingAudio] = useState(null);
  const audioRef = useRef(null);

  // Filters
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    startDate: '',
    endDate: '',
  });

  // Pagination
  const [pagination, setPagination] = useState({
    total: 0,
    limit: 20,
    offset: 0,
  });

  // Analytics
  const [analytics, setAnalytics] = useState(null);

  // Load sessions
  useEffect(() => {
    loadSessions();
    loadAnalytics();
  }, [filters, pagination.offset]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const params = {
        limit: pagination.limit,
        offset: pagination.offset,
        ...(filters.type && { type: filters.type }),
        ...(filters.status && { status: filters.status }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      };

      const response = await sessionsAPI.getSessions(params);
      const data = response.data?.data || response.data;
      setSessions(data.sessions || []);
      setPagination(prev => ({
        ...prev,
        total: data.pagination?.total || 0,
      }));
    } catch (error) {
      console.error('Failed to load sessions:', error);
      toast.error('Failed to load call logs');
    } finally {
      setLoading(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      const params = {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      };
      const response = await sessionsAPI.getAnalytics(params);
      setAnalytics(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load analytics:', error);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, offset: 0 }));
  };

  const handlePageChange = (newOffset) => {
    setPagination(prev => ({ ...prev, offset: newOffset }));
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString();
  };

  const getStatusBadge = (status) => {
    const colors = {
      COMPLETED: 'bg-green-500/20 text-green-400 border-green-500/30',
      IN_PROGRESS: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      RINGING: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
      INITIATED: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      FAILED: 'bg-red-500/20 text-red-400 border-red-500/30',
      NO_ANSWER: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
      BUSY: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
      CANCELLED: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    };
    return colors[status] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  };

  const getTypeBadge = (type) => {
    const colors = {
      MANUAL: 'bg-blue-500/20 text-blue-400',
      AI: 'bg-purple-500/20 text-purple-400',
    };
    return colors[type] || 'bg-gray-500/20 text-gray-400';
  };

  const playRecording = (url) => {
    if (playingAudio === url) {
      audioRef.current?.pause();
      setPlayingAudio(null);
    } else {
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
        setPlayingAudio(url);
      }
    }
  };

  const handleDeleteSession = async (id) => {
    if (!window.confirm('Are you sure you want to delete this call record?')) return;

    try {
      await sessionsAPI.deleteSession(id);
      toast.success('Call record deleted');
      loadSessions();
      if (selectedSession?.id === id) {
        setSelectedSession(null);
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
      toast.error('Failed to delete call record');
    }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);
  const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white">
      {/* Hidden audio element */}
      <audio ref={audioRef} onEnded={() => setPlayingAudio(null)} />

      {/* Header */}
      <header className="bg-gray-900/50 border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold">Call Logs</h1>
              <p className="text-gray-400 text-sm">View call history and recordings</p>
            </div>
          </div>

          <button
            onClick={loadSessions}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </header>

      <div className="p-6">
        {/* Analytics Cards */}
        {analytics && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">Total Calls</p>
              <p className="text-2xl font-bold text-white">{analytics.totalCalls || 0}</p>
            </div>
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">Manual Calls</p>
              <p className="text-2xl font-bold text-blue-400">{analytics.manualCalls || 0}</p>
            </div>
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">AI Calls</p>
              <p className="text-2xl font-bold text-purple-400">{analytics.aiCalls || 0}</p>
            </div>
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">Completed</p>
              <p className="text-2xl font-bold text-green-400">{analytics.completedCalls || 0}</p>
            </div>
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">Total Duration</p>
              <p className="text-2xl font-bold text-white">{formatDuration(analytics.totalDuration)}</p>
            </div>
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-400 text-sm">Avg Duration</p>
              <p className="text-2xl font-bold text-white">{formatDuration(analytics.avgDuration)}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4 mb-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm text-gray-400 mb-1">Call Type</label>
              <select
                value={filters.type}
                onChange={(e) => handleFilterChange('type', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              >
                <option value="">All Types</option>
                <option value="MANUAL">Manual</option>
                <option value="AI">AI</option>
              </select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm text-gray-400 mb-1">Status</label>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              >
                <option value="">All Status</option>
                <option value="COMPLETED">Completed</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="FAILED">Failed</option>
                <option value="NO_ANSWER">No Answer</option>
                <option value="BUSY">Busy</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm text-gray-400 mb-1">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm text-gray-400 mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={() => {
                  setFilters({ type: '', status: '', startDate: '', endDate: '' });
                }}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex gap-6">
          {/* Call List */}
          <div className="flex-1">
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <p className="text-gray-400">No call logs found</p>
                  <p className="text-gray-500 text-sm mt-1">Make some calls to see them here</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead className="bg-gray-800/50">
                    <tr>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Type</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">From</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">To</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Status</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Duration</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Date</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Recording</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {sessions.map((session) => (
                      <tr
                        key={session.id}
                        className={`hover:bg-gray-800/30 cursor-pointer transition-colors ${selectedSession?.id === session.id ? 'bg-gray-800/50' : ''}`}
                        onClick={() => setSelectedSession(session)}
                      >
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs ${getTypeBadge(session.type)}`}>
                            {session.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-white">{session.fromNumber}</td>
                        <td className="px-4 py-3 text-sm text-white">{session.toNumber}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs border ${getStatusBadge(session.status)}`}>
                            {session.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-400">{formatDuration(session.duration)}</td>
                        <td className="px-4 py-3 text-sm text-gray-400">{formatDate(session.createdAt)}</td>
                        <td className="px-4 py-3">
                          {session.recordingUrl ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                playRecording(session.recordingUrl);
                              }}
                              className={`p-2 rounded-lg transition-colors ${
                                playingAudio === session.recordingUrl
                                  ? 'bg-green-600 text-white'
                                  : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                              }`}
                            >
                              {playingAudio === session.recordingUrl ? (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                                </svg>
                              ) : (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              )}
                            </button>
                          ) : (
                            <span className="text-gray-600 text-sm">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSession(session.id);
                            }}
                            className="p-2 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* Pagination */}
              {pagination.total > pagination.limit && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800">
                  <p className="text-sm text-gray-400">
                    Showing {pagination.offset + 1} - {Math.min(pagination.offset + pagination.limit, pagination.total)} of {pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePageChange(Math.max(0, pagination.offset - pagination.limit))}
                      disabled={pagination.offset === 0}
                      className="px-3 py-1 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-600 rounded-lg text-sm transition-colors"
                    >
                      Previous
                    </button>
                    <span className="px-3 py-1 text-gray-400 text-sm">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      onClick={() => handlePageChange(pagination.offset + pagination.limit)}
                      disabled={pagination.offset + pagination.limit >= pagination.total}
                      className="px-3 py-1 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-600 rounded-lg text-sm transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Session Details Panel */}
          {selectedSession && (
            <div className="w-96 bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold">Call Details</h3>
                <button
                  onClick={() => setSelectedSession(null)}
                  className="p-1 hover:bg-gray-800 rounded"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                {/* Type & Status */}
                <div className="flex gap-2">
                  <span className={`px-3 py-1 rounded-full text-sm ${getTypeBadge(selectedSession.type)}`}>
                    {selectedSession.type} Call
                  </span>
                  <span className={`px-3 py-1 rounded-full text-sm border ${getStatusBadge(selectedSession.status)}`}>
                    {selectedSession.status}
                  </span>
                </div>

                {/* Phone Numbers */}
                <div className="bg-gray-800/50 rounded-lg p-4 space-y-3">
                  <div>
                    <p className="text-xs text-gray-500 uppercase">From</p>
                    <p className="text-white font-mono">{selectedSession.fromNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase">To</p>
                    <p className="text-white font-mono">{selectedSession.toNumber}</p>
                  </div>
                </div>

                {/* Duration & Time */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 uppercase">Duration</p>
                    <p className="text-xl font-bold text-white">{formatDuration(selectedSession.duration)}</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 uppercase">Direction</p>
                    <p className="text-lg text-white">{selectedSession.direction || 'OUTBOUND'}</p>
                  </div>
                </div>

                {/* Times */}
                <div className="bg-gray-800/50 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-sm">Created</span>
                    <span className="text-white text-sm">{formatDate(selectedSession.createdAt)}</span>
                  </div>
                  {selectedSession.startedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-400 text-sm">Started</span>
                      <span className="text-white text-sm">{formatDate(selectedSession.startedAt)}</span>
                    </div>
                  )}
                  {selectedSession.endedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-400 text-sm">Ended</span>
                      <span className="text-white text-sm">{formatDate(selectedSession.endedAt)}</span>
                    </div>
                  )}
                </div>

                {/* Agent */}
                {selectedSession.user && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-2">Agent</p>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-medium">
                          {selectedSession.user.firstName?.[0]}{selectedSession.user.lastName?.[0]}
                        </span>
                      </div>
                      <div>
                        <p className="text-white">{selectedSession.user.firstName} {selectedSession.user.lastName}</p>
                        <p className="text-gray-400 text-sm">{selectedSession.user.email}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Recording */}
                {selectedSession.recordingUrl && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-3">Recording</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => playRecording(selectedSession.recordingUrl)}
                        className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors ${
                          playingAudio === selectedSession.recordingUrl
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-700 hover:bg-gray-600 text-white'
                        }`}
                      >
                        {playingAudio === selectedSession.recordingUrl ? (
                          <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                            </svg>
                            Stop
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            Play
                          </>
                        )}
                      </button>
                      <a
                        href={selectedSession.recordingUrl}
                        download
                        className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </a>
                    </div>
                  </div>
                )}

                {/* Transcription */}
                {selectedSession.transcription && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-2">Transcription</p>
                    <p className="text-gray-300 text-sm whitespace-pre-wrap">{selectedSession.transcription}</p>
                  </div>
                )}

                {/* AI Script */}
                {selectedSession.aiScriptUsed && (
                  <div className="bg-purple-900/20 border border-purple-500/30 rounded-lg p-4">
                    <p className="text-xs text-purple-400 uppercase mb-2">AI Script Used</p>
                    <p className="text-gray-300 text-sm whitespace-pre-wrap">{selectedSession.aiScriptUsed}</p>
                  </div>
                )}

                {/* Notes */}
                {selectedSession.notes && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-2">Notes</p>
                    <p className="text-gray-300 text-sm">{selectedSession.notes}</p>
                  </div>
                )}

                {/* Disposition */}
                {selectedSession.disposition && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-2">Disposition</p>
                    <span className="px-3 py-1 bg-gray-700 rounded-full text-sm text-white">
                      {selectedSession.disposition}
                    </span>
                  </div>
                )}

                {/* Campaign */}
                {selectedSession.campaign && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 uppercase mb-2">Campaign</p>
                    <p className="text-white">{selectedSession.campaign.name}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CallLogsPage;
